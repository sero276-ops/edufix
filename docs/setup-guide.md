# Setup from scratch: from an empty AWS account to a working website

There are two ways. A browser is simpler: nothing has to be installed. Your own computer is more convenient if you often change the code.

## From a browser, with AWS CloudShell

CloudShell is a terminal inside the AWS console. It is already signed in to your account, so no access key is needed.

1. Get a Gemini key: step 3 below.
2. Sign in to the AWS console, choose the **US East (N. Virginia)** region and click the CloudShell icon `>_`.
3. Deploy the project. The repository must be public:

   ```bash
   git clone https://github.com/sero276-ops/edufix.git /tmp/edufix
   cd /tmp/edufix
   src/deployment-scripts/cloudshell.sh prod you@example.com
   ```

   The script installs Terraform and runs `deploy.sh` from step 4. It asks for the Gemini key, shows the plan and waits for `yes`.
4. Confirm the alerts: step 5 below.
5. Check the website and take the measurements. This takes about 10 minutes:

   ```bash
   src/deployment-scripts/cloudshell.sh check
   ```

The plan, the measurements and the AI answers are in `~/edufix-results`; download them with **Actions → Download file**.

CloudShell closes the session if the keyboard and the mouse are not used for 20 minutes, even when a command is still running. Click in the terminal from time to time during the deployment. If the session has closed, repeat step 3: the state is in S3, so nothing that was created is lost. If you see `Error acquiring the state lock`, look at the [common problems](operations.md#common-problems).

If the resources were created but the database or the website was not, run `src/deployment-scripts/cloudshell.sh finish`.

## From your own computer

### 1. Install the tools

macOS:

```bash
brew tap hashicorp/tap
brew install awscli hashicorp/tap/terraform openjdk@21 node libpq
brew link --force libpq
export PATH="$(brew --prefix openjdk@21)/bin:$PATH"
```

Windows: install WSL (`wsl --install`) and work in Ubuntu.

Check the versions:

| Command | Required |
|---|---|
| `aws --version` | 2.x |
| `terraform version` | 1.16 or newer |
| `java -version` | 21 |
| `node -v` | 20.19 or newer |
| `psql --version` | 14 or newer |

### 2. Give the terminal access to AWS

1. In the AWS console open **IAM → Users → Create user**, name `edufix-deployer`, policy `AdministratorAccess`.
2. On the user page: **Security credentials → Create access key → Command Line Interface**.
3. In the terminal:

```bash
aws configure                  # key, secret, region us-east-1, format json
aws sts get-caller-identity    # must show your account number
```

Delete this key after the defence: it gives full access to the account.

### 3. Get a Gemini key

1. Open https://aistudio.google.com/apikey and click **Create API key**.
2. In the **Rate limits** section of the same site look at the daily limit of `gemini-3.5-flash-lite` for your project. If it is below 500, lower `ai_daily_limit_total` in `terraform/envs/prod.tfvars`: our limit must be lower than the limit at Google.

Do not write the key down anywhere: the script asks for it.

### 4. Download the code and deploy

```bash
git clone https://github.com/sero276-ops/edufix.git
cd edufix
src/deployment-scripts/deploy.sh prod you@example.com
```

What the script does:

1. Creates the bucket for the state if it does not exist yet.
2. Builds the backend into `dist/backend.zip`.
3. Shows the plan, waits for `yes` and creates the resources. The plan of the first run is saved to `dist/terraform-plan-prod.txt`: it is needed for the appendix of the report, and later runs do not overwrite it.
4. Creates the tables, the tests and the application role in the database.
5. Builds the website, uploads it to S3 and resets the cache.
6. Checks five addresses and prints the public URL.

CloudFront and the Lambda snapshot take the longest. If the script is interrupted, run it again: it continues from the same place.

### 5. Confirm the alerts

An email “AWS Notification - Subscription Confirmation” arrives. Click **Confirm subscription**, otherwise the alerts will not be delivered.

### 6. Check

```bash
src/deployment-scripts/smoke-test.sh https://dxxxx.cloudfront.net
pip install -r tests/requirements.txt
BASE_URL=https://dxxxx.cloudfront.net pytest tests/api
```

Open the website in an incognito window and on a phone.

## Update

After changing the code or the settings, run `deploy.sh prod you@example.com` again. For the website only, run `deploy-frontend.sh`.

## Remove

```bash
src/deployment-scripts/destroy.sh prod you@example.com
```

Removing the Lambda network interfaces may take more than half an hour, this is normal. The state bucket remains and can be deleted by hand.
