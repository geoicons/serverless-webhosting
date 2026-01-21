import * as RequestRocket_service from "./RequestRocket_service";
import * as cdk from "aws-cdk-lib";

// Get the stack name from the environment; use the default value if it is not present
const STACK_NAME = process.env.STACK_NAME || "RequestRocket-website-test";
const STAGE = process.env.STAGE || "dev";
const RESOURCE_REGION = process.env.RESOURCE_REGION || "ap-southeast-2";

export class RequestRocketStack extends cdk.Stack {
    constructor(scope: cdk.App, id: string, props?: cdk.StackProps) {
        super(scope, id, props);

        new RequestRocket_service.JSONService(this, STACK_NAME, STAGE, RESOURCE_REGION);
    }
}

const app = new cdk.App();
new RequestRocketStack(app, STACK_NAME);
app.synth();
