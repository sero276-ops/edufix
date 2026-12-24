# Aurora DSQL: бессерверная база, совместимая с PostgreSQL.
# Пароля нет: приложение входит с временным IAM-токеном. Данные шифруются ключом AWS.

data "aws_region" "current" {}

resource "aws_dsql_cluster" "this" {
  deletion_protection_enabled = var.deletion_protection

  tags = { Name = var.name }
}
