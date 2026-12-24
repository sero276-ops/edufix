# База: PostgreSQL в контейнере на машине e2-micro. Такая машина и 30 ГБ диска входят в бесплатный лимит,
# а у Cloud SQL бесплатного лимита нет. Данные лежат на отдельном диске: машину можно пересоздать без потерь.

resource "google_service_account" "db" {
  account_id   = "${var.name}-db"
  display_name = "EduFix database VM"
}

# --- Пароль роли приложения: создаётся при запуске и хранится только в Secret Manager ---

ephemeral "random_password" "app" {
  length  = 32
  special = false
}

resource "google_secret_manager_secret" "password" {
  secret_id           = "${var.name}-db-password"
  deletion_protection = false

  replication {
    auto {}
  }
}

resource "google_secret_manager_secret_version" "password" {
  secret                 = google_secret_manager_secret.password.id
  secret_data_wo         = ephemeral.random_password.app.result
  secret_data_wo_version = var.password_version
}

resource "google_secret_manager_secret_iam_member" "db_reads_password" {
  secret_id = google_secret_manager_secret.password.id
  role      = "roles/secretmanager.secretAccessor"
  member    = google_service_account.db.member
}

# --- Диск с данными и его снимки ---

resource "google_compute_disk" "data" {
  name = "${var.name}-pgdata"
  type = "pd-standard"
  zone = var.zone
  size = 10
}

resource "google_compute_resource_policy" "daily" {
  count = var.daily_snapshots ? 1 : 0

  name = "${var.name}-daily-snapshot"

  snapshot_schedule_policy {
    schedule {
      daily_schedule {
        days_in_cycle = 1
        start_time    = "20:00" # 01:00 в Алматы, учеников на сайте почти нет
      }
    }

    retention_policy {
      max_retention_days = 7
    }
  }
}

resource "google_compute_disk_resource_policy_attachment" "daily" {
  count = var.daily_snapshots ? 1 : 0

  name = google_compute_resource_policy.daily[0].name
  disk = google_compute_disk.data.name
  zone = var.zone
}

# --- Машина ---

resource "google_compute_address" "db" {
  name         = "${var.name}-db"
  address_type = "INTERNAL"
  subnetwork   = var.subnet_id
}

data "google_compute_image" "cos" {
  family  = "cos-stable"
  project = "cos-cloud"
}

resource "google_compute_instance" "db" {
  name                      = "${var.name}-db"
  description               = "PostgreSQL for EduFix, no external address"
  machine_type              = "e2-micro"
  zone                      = var.zone
  tags                      = [var.network_tag]
  allow_stopping_for_update = true

  boot_disk {
    initialize_params {
      image = data.google_compute_image.cos.self_link
      type  = "pd-standard"
      size  = 10
    }
  }

  attached_disk {
    source      = google_compute_disk.data.id
    device_name = "pgdata"
  }

  # Блока access_config нет, значит, нет и внешнего адреса
  network_interface {
    subnetwork = var.subnet_id
    network_ip = google_compute_address.db.address
  }

  service_account {
    email  = google_service_account.db.email
    scopes = ["cloud-platform"]
  }

  shielded_instance_config {
    enable_secure_boot          = true
    enable_vtpm                 = true
    enable_integrity_monitoring = true
  }

  metadata = {
    enable-oslogin         = "TRUE"
    block-project-ssh-keys = "TRUE"
    google-logging-enabled = "true"
    schema-sql             = file(var.schema_file)
    data-sql               = file(var.data_file)
  }

  # Изменились таблицы или скрипт: Terraform пересоздаёт машину, и она применяет их при старте
  metadata_startup_script = templatefile("${path.module}/startup.sh.tftpl", {
    postgres_image = var.postgres_image
    secret         = google_secret_manager_secret.password.id
    revision       = sha256("${file(var.schema_file)}${file(var.data_file)}${var.password_version}")
  })

  # Новая версия системы выходит каждые несколько недель. Из-за неё машину не пересоздаём
  lifecycle {
    ignore_changes = [boot_disk[0].initialize_params[0].image]
  }

  depends_on = [
    google_secret_manager_secret_version.password,
    google_secret_manager_secret_iam_member.db_reads_password,
  ]
}
