# Сеть: одна подсеть для Cloud Run, вторая для машины с базой. Внешних адресов и NAT нет.
# До Gemini, Secret Manager и реестра образов трафик идёт внутри сети Google (Private Google Access),
# поэтому выйти в остальной интернет отсюда нельзя.

resource "google_compute_network" "this" {
  name                    = var.name
  auto_create_subnetworks = false
}

# Cloud Run берёт адреса из подсети сам, минимальный размер /26
resource "google_compute_subnetwork" "run" {
  name                     = "${var.name}-run"
  network                  = google_compute_network.this.id
  ip_cidr_range            = cidrsubnet(var.cidr_block, 6, 0)
  private_ip_google_access = true
}

resource "google_compute_subnetwork" "db" {
  name                     = "${var.name}-db"
  network                  = google_compute_network.this.id
  ip_cidr_range            = cidrsubnet(var.cidr_block, 8, 16)
  private_ip_google_access = true
}

# --- Входящие подключения: по умолчанию закрыто всё ---

resource "google_compute_firewall" "postgres" {
  name          = "${var.name}-allow-postgres"
  description   = "PostgreSQL: only from Cloud Run"
  network       = google_compute_network.this.id
  direction     = "INGRESS"
  source_ranges = [google_compute_subnetwork.run.ip_cidr_range]
  target_tags   = [var.db_tag]

  allow {
    protocol = "tcp"
    ports    = ["5432"]
  }
}

# 35.235.240.0/20: адреса Identity-Aware Proxy. Он пускает только тех, у кого есть роль в проекте
resource "google_compute_firewall" "iap_ssh" {
  name          = "${var.name}-allow-iap-ssh"
  description   = "Administrator SSH through Identity-Aware Proxy"
  network       = google_compute_network.this.id
  direction     = "INGRESS"
  source_ranges = ["35.235.240.0/20"]
  target_tags   = [var.db_tag]

  allow {
    protocol = "tcp"
    ports    = ["22"]
  }
}

# --- Исходящие подключения: только HTTPS к Google и база ---

resource "google_compute_firewall" "egress_allow" {
  name               = "${var.name}-egress-allow"
  description        = "HTTPS to Google APIs and Cloud Run"
  network            = google_compute_network.this.id
  direction          = "EGRESS"
  priority           = 1000
  destination_ranges = ["0.0.0.0/0"]

  allow {
    protocol = "tcp"
    ports    = ["443"]
  }
}

resource "google_compute_firewall" "egress_postgres" {
  name               = "${var.name}-egress-postgres"
  description        = "Cloud Run to PostgreSQL"
  network            = google_compute_network.this.id
  direction          = "EGRESS"
  priority           = 1000
  destination_ranges = [google_compute_subnetwork.db.ip_cidr_range]

  allow {
    protocol = "tcp"
    ports    = ["5432"]
  }
}

resource "google_compute_firewall" "egress_deny" {
  name               = "${var.name}-egress-deny"
  description        = "Everything else is blocked"
  network            = google_compute_network.this.id
  direction          = "EGRESS"
  priority           = 65000
  destination_ranges = ["0.0.0.0/0"]

  deny {
    protocol = "all"
  }
}
