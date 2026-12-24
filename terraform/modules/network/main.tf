# Сеть для Lambda: две приватные подсети в разных зонах, входящих подключений нет.
# Наружу функция ходит по IPv6 через egress-only шлюз. Он бесплатный, а за NAT-шлюз
# пришлось бы платить каждый час, даже когда сайтом никто не пользуется.

data "aws_availability_zones" "available" {
  state = "available"

  filter {
    name   = "opt-in-status"
    values = ["opt-in-not-required"]
  }
}

resource "aws_vpc" "this" {
  cidr_block                       = var.cidr_block
  assign_generated_ipv6_cidr_block = true
  enable_dns_support               = true
  enable_dns_hostnames             = true

  tags = { Name = var.name }
}

resource "aws_subnet" "private" {
  count = var.subnet_count

  vpc_id                          = aws_vpc.this.id
  availability_zone               = data.aws_availability_zones.available.names[count.index]
  cidr_block                      = cidrsubnet(var.cidr_block, 8, count.index + 10)
  ipv6_cidr_block                 = cidrsubnet(aws_vpc.this.ipv6_cidr_block, 8, count.index + 10)
  assign_ipv6_address_on_creation = true

  tags = { Name = "${var.name}-private-${count.index + 1}" }
}

resource "aws_egress_only_internet_gateway" "this" {
  vpc_id = aws_vpc.this.id

  tags = { Name = var.name }
}

resource "aws_route_table" "private" {
  vpc_id = aws_vpc.this.id

  route {
    ipv6_cidr_block        = "::/0"
    egress_only_gateway_id = aws_egress_only_internet_gateway.this.id
  }

  tags = { Name = "${var.name}-private" }
}

resource "aws_route_table_association" "private" {
  count = var.subnet_count

  subnet_id      = aws_subnet.private[count.index].id
  route_table_id = aws_route_table.private.id
}

# Группа по умолчанию остаётся без правил: случайно попавший в неё ресурс будет закрыт
resource "aws_default_security_group" "this" {
  vpc_id = aws_vpc.this.id

  tags = { Name = "${var.name}-default-closed" }
}

resource "aws_security_group" "lambda" {
  name        = "${var.name}-lambda"
  description = "EduFix Lambda: no inbound, outbound only HTTPS and PostgreSQL over IPv6"
  vpc_id      = aws_vpc.this.id

  tags = { Name = "${var.name}-lambda" }
}

resource "aws_vpc_security_group_egress_rule" "https" {
  security_group_id = aws_security_group.lambda.id
  description       = "Gemini API and SSM Parameter Store"
  cidr_ipv6         = "::/0"
  ip_protocol       = "tcp"
  from_port         = 443
  to_port           = 443
}

resource "aws_vpc_security_group_egress_rule" "postgres" {
  security_group_id = aws_security_group.lambda.id
  description       = "Aurora DSQL"
  cidr_ipv6         = "::/0"
  ip_protocol       = "tcp"
  from_port         = 5432
  to_port           = 5432
}
