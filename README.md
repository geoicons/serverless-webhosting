# Serverless Web Hosting with AWS CDK

A generic static website hosting solution built with AWS CDK. Deploys any Vue or React site to S3 and distributes it globally via CloudFront. The domain, certificate, and Route53 DNS wiring are all optional — you can deploy a fully working CloudFront URL immediately and add a custom domain later.

## Deployment Modes

### CloudFront-only (default)

Set `domain-name` to `none` (or leave it unset). Deploys S3 + CloudFront only. No certificate or Route53 records are created. The stack outputs a `*.cloudfront.net` URL you can use straight away.

```
push to main  →  deploy-website  →  CloudFrontDistributionUrl output
```

### Custom domain

Set `domain-name` to a real domain (e.g. `example.com`). Requires an existing Route53 hosted zone for that domain. Deploys the certificate stack first, then wires up CloudFront with the custom domain and creates Route53 A records for the apex and `www`.

```
push to main (domain-name=example.com)
  └── deploy-certificate  →  ACM wildcard cert in us-east-1
        └── deploy-website  →  CloudFront + Route53 A records
```

## AWS Resources Created

| Resource | Mode | Details |
|---|---|---|
| S3 Bucket (frontend) | Both | Private, accessed via CloudFront OAC |
| S3 Bucket (public) | Both | Public read, for static assets |
| CloudFront Distribution | Both | OAC origin, HTTPS redirect, SPA error responses, X-Robots-Tag header |
| ACM Certificate | Custom domain only | Wildcard + apex, us-east-1, DNS validated |
| Route53 A Records | Custom domain only | Apex (`domain.com`) and `www.domain.com` alias to CloudFront |

## Prerequisites

### 1. Node.js and Yarn

Node.js v20 or later is required. Install Yarn if you don't have it:

```bash
node --version        # must be >= 20
npm install -g yarn
yarn --version
```

### 2. AWS CDK CLI

```bash
yarn global add aws-cdk
cdk --version
```

### 3. AWS Account and Permissions

The deploying IAM user or role needs permissions for:

- `acm:*` — create and describe certificates
- `s3:*` — create buckets, upload objects, manage policies
- `cloudfront:*` — create and update distributions
- `route53:*` — look up hosted zones, create/update records
- `cloudformation:*` — create and update stacks
- `iam:CreateRole`, `iam:AttachRolePolicy`, `iam:PassRole` — CDK creates Lambda-backed custom resources for `BucketDeployment`
- `lambda:*` — CDK BucketDeployment uses a Lambda function to sync S3 content

### 4. CDK Bootstrap

If this is the first CDK deployment in the target account and region, bootstrap CDK first:

```bash
export AWS_ACCESS_KEY_ID="your-access-key"
export AWS_SECRET_ACCESS_KEY="your-secret-key"

# Bootstrap the website stack region
cdk bootstrap aws://ACCOUNT_ID/ap-southeast-2

# Bootstrap us-east-1 for the certificate stack
cdk bootstrap aws://ACCOUNT_ID/us-east-1
```

### 5. Route53 Hosted Zone

The target domain must already have a public hosted zone in Route53 **before** deployment. The certificate stack performs a `HostedZone.fromLookup` to validate the domain — it does not create the hosted zone.

To check whether a hosted zone exists:

```bash
aws route53 list-hosted-zones-by-name --dns-name example.com
```

If one doesn't exist, create it in the AWS Console or via CLI, then update your domain registrar's nameservers to match the NS records Route53 assigns.

### 6. GitHub Repository Secrets

For automated deployment via GitHub Actions, add these secrets to the repository (`Settings → Secrets and variables → Actions`):

| Secret                       | Description                               |
| ---------------------------- | ----------------------------------------- |
| `AWS_ACCESS_KEY_ID_PROD`     | AWS access key for the deployment account |
| `AWS_SECRET_ACCESS_KEY_PROD` | AWS secret key for the deployment account |

## Project Structure

```
serverless-webhosting/
├── src/
│   ├── app.ts                      # Website stack entry point
│   ├── website_service.ts          # Main construct (Route53 + cert + S3 + CloudFront)
│   ├── certificate/
│   │   ├── app.ts                  # Certificate stack entry point
│   │   └── certificate_service.ts  # ACM certificate construct
│   ├── stack/
│   │   ├── buckets.ts              # S3 bucket + BucketDeployment
│   │   ├── cloudfront.ts           # CloudFront distribution (OAC)
│   │   └── utilities.ts            # Naming helpers
│   ├── reactfrontend/              # React template app
│   ├── vuefrontend/                # Vue template app
│   └── public/                     # Static assets deployed to public bucket
├── .github/workflows/
│   ├── deploy.yaml                 # Trigger: push to main or workflow_dispatch
│   ├── deploy_certificate_base.yaml # Reusable: certificate stack deploy
│   └── deploy_website_base.yaml    # Reusable: website stack deploy
├── cdk.json                        # CDK app entry (node ./src/app.js)
├── package.json
└── tsconfig.json
```

## Automated Deployment (GitHub Actions)

Push to `main` triggers `deploy.yaml`, which runs two jobs in sequence:

```
push to main
  └── deploy-certificate  (deploy_certificate_base.yaml)
        ├── Deploys ACM certificate to us-east-1
        ├── Outputs certificate ARN
        └── deploy-website  (needs: deploy-certificate)
              ├── Installs + builds frontend
              └── Deploys S3 + CloudFront + Route53
```

### Workflow Inputs

When triggered manually via `workflow_dispatch`, all four inputs can be overridden. On a `push` the defaults apply.

| Input           | Default          | Description                                                          |
| --------------- | ---------------- | -------------------------------------------------------------------- |
| `domain-name`   | `none`           | Bare domain — no protocol, no `www`. Use `none` for CloudFront-only mode |
| `aws-region`    | `ap-southeast-2` | Region for the website stack                                         |
| `account-id`    | `495599777527`   | AWS account ID                                                       |
| `frontend-type` | `vue`            | `vue` or `react`                                                     |

### Required GitHub Secrets

| Secret                       | Used for    |
| ---------------------------- | ----------- |
| `AWS_ACCESS_KEY_ID_PROD`     | Both stacks |
| `AWS_SECRET_ACCESS_KEY_PROD` | Both stacks |

## Local Development

### Install Dependencies

```bash
yarn installall       # root + react + vue frontends
```

### Build

```bash
yarn buildall         # compiles TypeScript + builds both frontends
yarn build            # TypeScript only (CDK stack)
yarn buildvue         # Vue frontend only
yarn buildreact       # React frontend only
```

### Deploy Locally

Set the required environment variables, then synthesize or deploy:

```bash
# Certificate stack
export DOMAIN_NAME="example.com"
export ACCOUNT="123456789012"
export STACK_NAME="webhosting-certificate-stack"
yarn cdk synth --app "node ./src/certificate/app.js"
yarn cdk deploy --app "node ./src/certificate/app.js" --require-approval never

# Website stack (after certificate is deployed)
export DOMAIN_NAME="example.com"
export CERTIFICATE_ARN="arn:aws:acm:us-east-1:123456789012:certificate/..."
export RESOURCE_REGION="ap-southeast-2"
export ACCOUNT="123456789012"
export STACK_NAME="webhosting-website-stack"
export FRONTEND_TYPE="vue"
yarn cdk synth
yarn deploy
```

### CDK Commands

```bash
yarn cdk synth        # preview CloudFormation template
yarn cdk diff         # diff against deployed stack
yarn cdk destroy      # tear down the stack
```

## Environment Variables

### Website stack (`src/app.ts`)

| Variable          | Default                    | Description                                  |
| ----------------- | -------------------------- | -------------------------------------------- |
| `STACK_NAME`      | `serverless-website-stack` | CloudFormation stack name                    |
| `STAGE`           | `prod`                     | Controls S3 removal policy (`prod` = RETAIN) |
| `RESOURCE_REGION` | `ap-southeast-2`           | AWS region for the stack                     |
| `ACCOUNT`         | `123456789012`             | AWS account ID                               |
| `DOMAIN_NAME`     | `website.com`              | Bare domain name                             |
| `CERTIFICATE_ARN` | _(required)_               | ACM certificate ARN from certificate stack   |
| `FRONTEND_TYPE`   | `vue`                      | `vue` or `react`                             |

### Certificate stack (`src/certificate/app.ts`)

| Variable      | Default                        | Description               |
| ------------- | ------------------------------ | ------------------------- |
| `STACK_NAME`  | `serverless-certificate-stack` | CloudFormation stack name |
| `ACCOUNT`     | `123456789012`                 | AWS account ID            |
| `DOMAIN_NAME` | `website.com`                  | Bare domain name          |

## Stack Outputs

### Certificate stack

| Output           | Description                         |
| ---------------- | ----------------------------------- |
| `CertificateArn` | ARN of the wildcard ACM certificate |

### Website stack

| Output                              | Description                              |
| ----------------------------------- | ---------------------------------------- |
| `FrontendBucketName-website`        | S3 bucket name serving the frontend      |
| `FrontendBucketArn-website`         | ARN of the frontend bucket               |
| `CloudFrontDistributionUrl-website` | CloudFront distribution URL              |
| `CustomDomain-website`              | Custom domain URL (`https://domain.com`) |

```bash
aws cloudformation describe-stacks \
  --stack-name webhosting-website-stack \
  --query 'Stacks[0].Outputs'
```

## Resource Naming

Resources follow the pattern:

```
{STACK_NAME}-{RESOURCE_REGION}-{STAGE}-{RESOURCE_TYPE}
```

Example with `STACK_NAME=serverless-website-stack`, `RESOURCE_REGION=ap-southeast-2`, `STAGE=prod`:

```
webhosting-website-stack-ap-southeast-2-prod-frontend   (S3 bucket)
webhosting-website-stack-ap-southeast-2-prod-public     (public S3 bucket)
```

## Frontend Development

Both frontends are template starter apps. Replace them with your own site or use them as a starting point.

```bash
# Vue — starts on http://localhost:3000
cd src/vuefrontend && yarn dev

# React — starts on http://localhost:5173
cd src/reactfrontend && yarn dev
```

Build output (`dist/`) is what gets deployed to S3. The `FRONTEND_TYPE` variable determines which dist folder CDK packages.

## Security

- Frontend S3 bucket is **private**; CloudFront accesses it via **Origin Access Control (OAC)**
- HTTPS is enforced via CloudFront viewer protocol policy (`REDIRECT_TO_HTTPS`)
- SPA routing is handled via CloudFront error responses (403/404 → 200 `/index.html`, TTL 0)
- `X-Robots-Tag: index, follow` response header is applied to all responses
- Production buckets use `RemovalPolicy.RETAIN` to prevent accidental data loss

## Troubleshooting

**Certificate validation pending** — DNS validation records are created automatically in Route53. ACM can take a few minutes to detect them and issue the certificate. The CDK deploy will wait until validation completes.

**HostedZone lookup fails during synth** — AWS credentials must be configured before `cdk synth` because the hosted zone lookup requires a live API call. The workflows configure credentials before synth for this reason.

**CloudFront not serving updated content** — CloudFront caches aggressively. Create an invalidation to force a refresh:

```bash
aws cloudfront create-invalidation --distribution-id DIST_ID --paths "/*"
```

**SPA routes return 404** — Ensure CloudFront error responses are in place (they are by default in this stack). Check that your frontend router is configured for history mode.

## Technology Stack

- **Infrastructure**: AWS CDK v2, TypeScript
- **Frontend frameworks**: React 19 / Vue 3
- **Build tools**: Vite
- **AWS services**: ACM, S3, CloudFront, Route53, CloudFormation
- **Package manager**: Yarn
- **CI/CD**: GitHub Actions

## License

This project is licensed under the **Creative Commons Attribution-NonCommercial 4.0 International License (CC BY-NC 4.0)**.

You are free to use, share, and modify this project for personal, educational, or non-commercial purposes with attribution. Commercial use requires a separate license — contact the author.

See the [LICENSE](LICENSE) file for full details.

**Author: RequestRocket**
