import { CfnOutput } from "aws-cdk-lib";
import { Construct } from "constructs";
import * as route53 from "aws-cdk-lib/aws-route53";
import * as acm from "aws-cdk-lib/aws-certificatemanager";
import { generate_composite_string } from "./stack/utilities";
import { createBuckets } from "./stack/buckets";
import { createCloudFront } from "./stack/cloudfront";

export class WebsiteService extends Construct {
    constructor(
        scope: Construct,
        stack_name: string,
        stage: string,
        resource_region: string,
        domain_name: string,
        certificate_arn: string,
        frontend_type: string,
    ) {
        super(scope, stack_name);

        const prefix = `${stack_name}-${resource_region}-${stage}`;

        // A domain is considered configured when both a non-sentinel domain name and a
        // certificate ARN are present. Without them the stack deploys S3 + CloudFront only,
        // and the CloudFront *.cloudfront.net URL is used for access.
        const hasDomain =
            certificate_arn !== "" &&
            domain_name !== "" &&
            domain_name !== "none";

        const certificate = hasDomain
            ? acm.Certificate.fromCertificateArn(this, "ImportedCertificate", certificate_arn)
            : undefined;

        // Create S3 buckets and deploy the frontend distribution
        const { frontendBucket } = createBuckets(this, stack_name, stage, prefix, frontend_type);

        // Create the CloudFront distribution — custom domain/cert are optional
        const distribution = createCloudFront(
            this,
            frontendBucket,
            stack_name,
            hasDomain ? domain_name : undefined,
            certificate,
        );

        if (hasDomain) {
            // Look up the existing hosted zone — must exist before deployment
            const zone = route53.HostedZone.fromLookup(this, "Zone", { domainName: domain_name });

            // Route53 A alias records pointing to the CloudFront distribution.
            // EvaluateTargetHealth must be false — CloudFront alias targets do not support it.
            // Z2FDTNDATAQYW2 is the fixed hosted zone ID for all CloudFront distributions.
            const cfHostedZoneId = "Z2FDTNDATAQYW2";
            const cfDnsName = distribution.distributionDomainName;

            new route53.CfnRecordSet(this, "website-apex-record", {
                hostedZoneId: zone.hostedZoneId,
                name: `${domain_name}.`,
                type: "A",
                aliasTarget: {
                    dnsName: cfDnsName,
                    hostedZoneId: cfHostedZoneId,
                    evaluateTargetHealth: false,
                },
            });

            new route53.CfnRecordSet(this, "website-www-record", {
                hostedZoneId: zone.hostedZoneId,
                name: `www.${domain_name}.`,
                type: "A",
                aliasTarget: {
                    dnsName: cfDnsName,
                    hostedZoneId: cfHostedZoneId,
                    evaluateTargetHealth: false,
                },
            });
        }

        // CloudFormation outputs
        let exportName: string;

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

        exportName = generate_composite_string("CloudFrontDistributionUrl-website", stack_name, "-");
        new CfnOutput(this, "CloudFrontDistributionUrl-website", {
            exportName: exportName,
            value: `https://${distribution.distributionDomainName}`,
        });

        if (hasDomain) {
            exportName = generate_composite_string("CustomDomain-website", stack_name, "-");
            new CfnOutput(this, "CustomDomain-website", {
                exportName: exportName,
                value: `https://${domain_name}`,
            });
        }
    }
}
