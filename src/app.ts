import * as website_service from "./website_service";
import * as cdk from "aws-cdk-lib";

const STACK_NAME = process.env.STACK_NAME || "serverless-website-stack";
const STAGE = process.env.STAGE || "prod";
const RESOURCE_REGION = process.env.RESOURCE_REGION || "ap-southeast-2";
const ACCOUNT = process.env.ACCOUNT || "444999777111";
// "none" is the sentinel value meaning: no custom domain, deploy CloudFront-only
const DOMAIN_NAME = process.env.DOMAIN_NAME || "none";
const CERTIFICATE_ARN = process.env.CERTIFICATE_ARN || "";
const FRONTEND_TYPE = process.env.FRONTEND_TYPE || "vue";

export class WebhostingStack extends cdk.Stack {
    constructor(scope: cdk.App, id: string, props?: cdk.StackProps) {
        super(scope, id, props);

        new website_service.WebsiteService(
            this,
            STACK_NAME,
            STAGE,
            RESOURCE_REGION,
            DOMAIN_NAME,
            CERTIFICATE_ARN,
            FRONTEND_TYPE,
        );
    }
}

// Enable cross-region CDK features — required when a CloudFront distribution
// in one region references an ACM certificate that lives in us-east-1.
const app = new cdk.App({
    context: {
        "@aws-cdk/core:enableCrossRegionReferences": true,
        "@aws-cdk/aws-cloudfront:crossRegionReferences": true,
    },
});

new WebhostingStack(app, STACK_NAME, {
    env: {
        account: ACCOUNT,
        region: RESOURCE_REGION,
    },
    crossRegionReferences: true,
});

app.synth();
