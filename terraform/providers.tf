terraform {
  required_version = ">= 1.16.0"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.0"
    }
  }
}

provider "aws" {
  region = var.aws_region

  # Метки попадают на все ресурсы: по ним видно, что относится к проекту
  default_tags {
    tags = {
      Project     = "edufix"
      Environment = var.environment
      ManagedBy   = "terraform"
    }
  }
}
