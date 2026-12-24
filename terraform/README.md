# EduFix infrastructure

```
terraform/
├── main.tf          connects the modules
├── variables.tf     inputs with validation
├── outputs.tf       addresses and names for the scripts
├── providers.tf     versions of Terraform and the provider, common tags
├── backend.tf       state in S3 with locking
├── envs/            dev and prod: variable values and the state key
├── bootstrap/       once per account: the bucket for the state
└── modules/
    ├── network/         VPC, private subnets, egress-only gateway, security group
    ├── database/        Aurora DSQL cluster
    ├── api/             Lambda, API Gateway, IAM role, Gemini key in SSM
    ├── frontend/        S3, CloudFront, security headers
    └── observability/   metrics, alarms, dashboard, budget
```

## Running the commands by hand

Usually `src/deployment-scripts/deploy.sh` does everything. Step by step:

```bash
export TF_VAR_alert_email=you@example.com
read -rs TF_VAR_gemini_api_key && export TF_VAR_gemini_api_key
ACCOUNT=$(aws sts get-caller-identity --query Account --output text)

terraform init -backend-config=envs/prod.s3.tfbackend -backend-config="bucket=edufix-tfstate-$ACCOUNT"
terraform plan -var-file=envs/prod.tfvars
terraform apply -var-file=envs/prod.tfvars
```

The backend archive is needed before `plan`: `src/deployment-scripts/build-backend.sh`.

## Environments

| | dev | prod |
|---|---|---|
| State | `dev/terraform.tfstate` | `prod/terraform.tfstate` |
| Lambda | 1024 MB, no VPC | 1769 MB, in private VPC subnets |
| AI requests | 1 per second, 100 per day | 2 per second, 400 per day |
| Logs | 3 days | 14 days |

Resource names start with `edufix-dev` or `edufix-prod`, so both environments live in one account and do not affect each other.

## Rules

- The Gemini key is passed through `TF_VAR_gemini_api_key`. The variable is declared as `ephemeral`, and the SSM parameter is written through `value_wo`, so the key gets into neither the plan nor the state.
- `.terraform.lock.hcl` is committed, `.terraform/` and `*.tfstate` are not.
- Before a commit: `terraform fmt -recursive`, `terraform validate`, `checkov -d terraform --config-file .checkov.yaml` from the root.
