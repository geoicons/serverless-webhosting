import * as s3 from "aws-cdk-lib/aws-s3";
import * as acm from "aws-cdk-lib/aws-certificatemanager";
import * as cloudfront from "aws-cdk-lib/aws-cloudfront";
import * as origins from "aws-cdk-lib/aws-cloudfront-origins";
import { Duration } from "aws-cdk-lib";
import { Construct } from "constructs";
import { generate_composite_string } from "./utilities";

export function createCloudFront(
    scope: Construct,
    websiteBucket: s3.Bucket,
    stack_name: string,
    domainName?: string,
    certificate?: acm.ICertificate,
): cloudfront.Distribution {
    // Instruct Google, AI crawlers and browsers to index and follow links.
    // Redundant with robots.txt but honoured by crawlers that inspect HTTP headers directly.
    const responseHeadersPolicy = new cloudfront.ResponseHeadersPolicy(
        scope,
        generate_composite_string("ResponseHeadersPolicy", stack_name, "-"),
        {
            customHeadersBehavior: {
                customHeaders: [
                    {
                        header: "X-Robots-Tag",
                        value: "index, follow",
                        override: true,
                    },
                ],
            },
        },
    );

    const distribution = new cloudfront.Distribution(
        scope,
        generate_composite_string("WebsiteDistribution", stack_name, "-"),
        {
            // Attach certificate and custom domain names only when both are provided.
            // When omitted the distribution is reachable via its default *.cloudfront.net URL.
            ...(certificate && domainName
                ? { certificate, domainNames: [domainName, `www.${domainName}`] }
                : {}),
            defaultBehavior: {
                // OAC keeps the bucket private; CDK automatically adds the required bucket policy
                origin: origins.S3BucketOrigin.withOriginAccessControl(websiteBucket),
                viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
                cachePolicy: cloudfront.CachePolicy.CACHING_OPTIMIZED,
                responseHeadersPolicy,
            },
            defaultRootObject: "index.html",
            // SPA routing: serve index.html for 403/404 so the client-side router can handle the path.
            // ttl: 0 prevents CloudFront from caching error responses.
            errorResponses: [
                { httpStatus: 403, responseHttpStatus: 200, responsePagePath: "/index.html", ttl: Duration.seconds(0) },
                { httpStatus: 404, responseHttpStatus: 200, responsePagePath: "/index.html", ttl: Duration.seconds(0) },
            ],
        },
    );

    return distribution;
}
