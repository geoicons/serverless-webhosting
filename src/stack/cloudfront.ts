import * as s3 from "aws-cdk-lib/aws-s3";
import * as cloudfront from "aws-cdk-lib/aws-cloudfront";
import * as origins from "aws-cdk-lib/aws-cloudfront-origins";
import { Construct } from "constructs";
import { generate_composite_string } from "./utilities";

export function createBackendCloudFront(scope: Construct, websiteBucket: s3.Bucket, stack_name: string) {
    // Create CloudFront Origin Access Identity (OAI) - simpler approach
    const originAccessIdentity = new cloudfront.OriginAccessIdentity(
        scope,
        generate_composite_string("CloudFrontOriginAccessIdentity", stack_name, "-"),
        {
            comment: "Access from CloudFront to S3 bucket",
        }
    );

    // Grant CloudFront access to the S3 bucket
    websiteBucket.grantRead(originAccessIdentity);

    // Create CloudFront distribution
    const distribution = new cloudfront.Distribution(
        scope,
        generate_composite_string("WebsiteDistribution", stack_name, "-"),
        {
            defaultBehavior: {
                origin: new origins.S3Origin(websiteBucket, {
                    originAccessIdentity,
                }),
                viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
                cachePolicy: cloudfront.CachePolicy.CACHING_OPTIMIZED,
            },
            defaultRootObject: "index.html",
            errorResponses: [
                {
                    httpStatus: 404,
                    responseHttpStatus: 200,
                    responsePagePath: "/index.html",
                },
                {
                    httpStatus: 403,
                    responseHttpStatus: 200,
                    responsePagePath: "/index.html",
                },
            ],
        }
    );

    return distribution;
}
