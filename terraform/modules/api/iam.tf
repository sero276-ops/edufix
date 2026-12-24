# Минимальные права Lambda: свои логи, свой кластер, свой параметр и сетевые интерфейсы VPC.

data "aws_iam_policy_document" "assume" {
  statement {
    actions = ["sts:AssumeRole"]

    principals {
      type        = "Service"
      identifiers = ["lambda.amazonaws.com"]
    }
  }
}

resource "aws_iam_role" "function" {
  name               = local.function_name
  description        = "Execution role of the EduFix API"
  assume_role_policy = data.aws_iam_policy_document.assume.json
}

data "aws_iam_policy_document" "function" {
  statement {
    sid       = "WriteOwnLogs"
    actions   = ["logs:CreateLogStream", "logs:PutLogEvents"]
    resources = ["${aws_cloudwatch_log_group.function.arn}:*"]
  }

  statement {
    sid       = "ConnectToDatabase"
    actions   = ["dsql:DbConnect"] # не DbConnectAdmin: менять таблицы приложение не может
    resources = [var.database.arn]
  }

  # Отдельное право на KMS не нужно: ключ aws/ssm доступен тем, кому разрешён сам параметр
  statement {
    sid       = "ReadGeminiKey"
    actions   = ["ssm:GetParameter"]
    resources = [aws_ssm_parameter.gemini_key.arn]
  }

  dynamic "statement" {
    for_each = var.vpc_config == null ? [] : [1]

    content {
      sid = "ManageVpcInterfaces"
      actions = [
        "ec2:AssignPrivateIpAddresses",
        "ec2:CreateNetworkInterface",
        "ec2:DeleteNetworkInterface",
        "ec2:DescribeNetworkInterfaces",
        "ec2:DescribeSubnets",
        "ec2:UnassignPrivateIpAddresses",
      ]
      resources = ["*"] # эти действия не поддерживают ограничение по ресурсу до создания интерфейса
    }
  }
}

resource "aws_iam_role_policy" "function" {
  name   = "edufix-api"
  role   = aws_iam_role.function.id
  policy = data.aws_iam_policy_document.function.json
}
