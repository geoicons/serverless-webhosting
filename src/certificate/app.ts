import * as certificate_service from "./certificate_service";
import * as cdk from "aws-cdk-lib";

const ACCOUNT = process.env.ACCOUNT || "444999777111";
const STACKNAME = process.env.STACK_NAME || "serverless-certificate-stack";
const DOMAIN_NAME = process.env.DOMAIN_NAME || "website.com";

const app = new cdk.App();
new certificate_service.CertificateStack(app, STACKNAME, {
    domainName: DOMAIN_NAME,
    env: {
        account: ACCOUNT,
        region: "us-east-1", // Certificate must be in us-east-1 for CloudFront
    },
});
app.synth();
