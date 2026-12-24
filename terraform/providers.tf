terraform {
  required_version = ">= 1.16.0"

  required_providers {
    google = {
      source  = "hashicorp/google"
      version = "~> 8.0"
    }
    random = {
      source  = "hashicorp/random"
      version = "~> 3.7"
    }
  }
}

provider "google" {
  project = var.project_id
  region  = var.region
  zone    = var.zone

  # Без этого Google не принимает запросы к бюджетам от обычного пользователя
  user_project_override = true
  billing_project       = var.project_id

  # Метки попадают на все ресурсы: по ним видно, что относится к проекту
  default_labels = {
    project     = "edufix"
    environment = var.environment
    managed-by  = "terraform"
  }
}
