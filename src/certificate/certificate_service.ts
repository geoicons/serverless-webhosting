import * as cdk from "aws-cdk-lib";
import * as acm from "aws-cdk-lib/aws-certificatemanager";
import * as route53 from "aws-cdk-lib/aws-route53";
import { Construct } from "constructs";

export interface CertificateStackProps extends cdk.StackProps {
    domainName?: string;
}

export class CertificateStack extends cdk.Stack {
    public readonly certificateArn: string;

    constructor(scope: Construct, id: string, props?: CertificateStackProps) {
        // Force the stack into us-east-1 — required for CloudFront ACM certificates
        super(scope, id, {
            ...props,
            env: {
                account: props?.env?.account,
                region: "us-east-1",
            },
        });

        const domainName = props?.domainName || "website.com";

        const zone = route53.HostedZone.fromLookup(this, "Zone", {
            domainName: domainName,
        });

        // Wildcard cert covers all subdomains; apex SAN covers the root domain.
        // CloudFront requires each alternate domain to be explicitly listed on the cert.
        const certificate = new acm.Certificate(this, "CloudFrontCertificate", {
            domainName: `*.${domainName}`,
            subjectAlternativeNames: [domainName],
            validation: acm.CertificateValidation.fromDns(zone),
        });

        this.certificateArn = certificate.certificateArn;

        new cdk.CfnOutput(this, "CertificateArn", {
            value: this.certificateArn,
            description: "ARN of the wildcard certificate for CloudFront",
            exportName: `${id}-CertificateArn`,
        });
    }
}
