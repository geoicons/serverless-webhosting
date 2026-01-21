import { CfnOutput, RemovalPolicy } from "aws-cdk-lib";
import { Construct } from "constructs";
import * as s3 from "aws-cdk-lib/aws-s3";
import * as S3Deployment from "aws-cdk-lib/aws-s3-deployment";
import { generate_composite_string } from "./stack/utilities";
import { createBuckets } from "./stack/buckets";
import { createBackendCloudFront } from "./stack/cloudfront";
// =====================================================================================
// Global Parameters
// =====================================================================================

export class JSONService extends Construct {
    constructor(scope: Construct, stack_name: string, stage: string, resource_region: string) {
        super(scope, stack_name);

        console.log("stack_name from app.ts", stack_name);
        console.log("stage from app.ts", stage);
        console.log("DEPLOYMENT_STAGE from process.env", process.env.DEPLOYMENT_STAGE);

        const prefix = `${stack_name}-${resource_region}-${stage}`;

        // =====================================================================================
        // Create S3 buckets
        // =====================================================================================

        // Frontend Buckets
        const { frontendBucket, publicBucket, FEdestinationKeyPrefix, AssetsdestinationKeyPrefix } = createBuckets(
            this,
            stack_name,
            stage,
            prefix,
            "vue"
        );

        // Create CloudFront distribution
        const cloudfrontDistribution = createBackendCloudFront(this, frontendBucket, stack_name);

        // =====================================================================================
        // CDK OUTPUTS
        // =====================================================================================

        // Add an output to the stack
        let exportName: string;

        // Add outputs for frontend bucket name and ARN
        exportName = generate_composite_string("FrontendBucketName-website", stack_name, "-");
        new CfnOutput(this, "FrontendBucketName-website", {
            exportName: exportName,
            value: frontendBucket.bucketName,
        });

        exportName = generate_composite_string("FrontendBucketArn-website", stack_name, "-");
        new CfnOutput(this, "FrontendBucketArn-website", {
            exportName: exportName,
            value: frontendBucket.bucketArn,
        });

        // Add output for CloudFront Distribution URL
        exportName = generate_composite_string("CloudFrontDistributionUrl-website", stack_name, "-");
        new CfnOutput(this, "CloudFrontDistributionUrl-website", {
            exportName: exportName,
            value: `https://${cloudfrontDistribution.distributionDomainName}`,
        });
    }
}
