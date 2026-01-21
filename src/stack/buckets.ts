import { Construct } from "constructs";
import * as s3 from "aws-cdk-lib/aws-s3";
import { RemovalPolicy } from "aws-cdk-lib";
import * as S3Deployment from "aws-cdk-lib/aws-s3-deployment";
import { append_prefix } from "./utilities";

export function createBuckets(
    scope: Construct,
    stack_name: string,
    stage: string,
    prefix: string,
    frontendType: string
) {
    const bucketConfig: s3.BucketProps = {
        removalPolicy: stage === "prod" ? RemovalPolicy.RETAIN : RemovalPolicy.DESTROY,
        autoDeleteObjects: stage === "prod" ? false : true,
    };

    // Frontend Buckets
    const frontendBucket = new s3.Bucket(scope, "Frontend", {
        ...bucketConfig,
        bucketName: append_prefix("frontend", prefix),
    });

    // Deploy website content into the Frontend Bucket
    let FEdestinationKeyPrefix = "/"; // this is the default

    new S3Deployment.BucketDeployment(scope, "Frontend Deployment", {
        sources: [S3Deployment.Source.asset(`./src/${frontendType}frontend/dist/`)],
        destinationBucket: frontendBucket,
        destinationKeyPrefix: FEdestinationKeyPrefix, // optional prefix in destination bucket
    });

    // Update default bucket config for public data access
    let publicBucketConfig = {
        publicReadAccess: true,
        blockPublicAccess: new s3.BlockPublicAccess({
            blockPublicAcls: false,
            ignorePublicAcls: false,
            blockPublicPolicy: false,
            restrictPublicBuckets: false,
        }),
    };
    publicBucketConfig = { ...bucketConfig, ...publicBucketConfig };

    // Public Assets Bucket
    const publicBucket = new s3.Bucket(scope, "Public", {
        ...publicBucketConfig,
        bucketName: append_prefix("public", prefix),
    });

    // Deploy public assets from /src/public
    let AssetsdestinationKeyPrefix = "/";
    new S3Deployment.BucketDeployment(scope, "Public Assets Deployment", {
        sources: [S3Deployment.Source.asset("./src/public/")],
        destinationBucket: publicBucket,
        destinationKeyPrefix: AssetsdestinationKeyPrefix, // optional prefix in destination bucket
    });

    return { frontendBucket, publicBucket, FEdestinationKeyPrefix, AssetsdestinationKeyPrefix };
}
