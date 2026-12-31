terraform {
  required_version = ">= 1.11"
  backend "s3" {
    bucket       = "riffdays-prd-tfstate"
    key          = "recordings.tfstate"
    region       = "ap-northeast-1"
    encrypt      = true
    use_lockfile = true
  }
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.0"
    }
  }
}

provider "aws" {
  region = "ap-northeast-1"
  default_tags {
    tags = {
      Project     = "riffdays"
      Environment = "production"
      ManagedBy   = "terraform"
      Agent       = "shared"
    }
  }
}

module "recordings" {
  source          = "../../modules/recordings"
  environment     = "prd"
  allowed_origins = ["https://riffdays.kumagaias.com", "https://riffdays.amplify.app"]
}

output "bucket_name" {
  value = module.recordings.bucket_name
}

output "origin" {
  value = module.recordings.origin
}
