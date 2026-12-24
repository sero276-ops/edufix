# Запускается один раз на проект: создаёт бакет для state и хранилище образов.
# State самого bootstrap остаётся на диске и в git не попадает. Если он потеряется,
# ресурсы можно вернуть под управление командой terraform import.

terraform {
  required_version = ">= 1.16.0"

  required_providers {
    google = {
      source  = "hashicorp/google"
      version = "~> 8.0"
    }
  }
}

variable "project_id" {
  description = "ID проекта Google Cloud."
  type        = string
}

variable "region" {
  description = "Регион для бакета и образов."
  type        = string
  default     = "us-east1"
}

provider "google" {
  project = var.project_id
  region  = var.region

  default_labels = {
    project    = "edufix"
    managed-by = "terraform"
  }
}

resource "google_storage_bucket" "state" {
  name                        = "${var.project_id}-tfstate"
  location                    = var.region
  uniform_bucket_level_access = true
  public_access_prevention    = "enforced"

  # Версии позволяют вернуть state, если его испортили
  versioning {
    enabled = true
  }

  lifecycle_rule {
    action {
      type = "Delete"
    }

    condition {
      days_since_noncurrent_time = 90
      with_state                 = "ARCHIVED"
    }
  }

  lifecycle {
    prevent_destroy = true
  }
}

resource "google_artifact_registry_repository" "images" {
  repository_id = "edufix"
  location      = var.region
  format        = "DOCKER"
  description   = "Образы api и web"

  # Бесплатно 0,5 ГБ: оставляем по две последние версии каждого образа
  cleanup_policies {
    id     = "keep-two"
    action = "KEEP"

    most_recent_versions {
      keep_count = 2
    }
  }

  cleanup_policies {
    id     = "delete-old"
    action = "DELETE"

    condition {
      older_than = "86400s"
    }
  }
}

output "state_bucket" {
  description = "Имя бакета для terraform init -backend-config."
  value       = google_storage_bucket.state.name
}
