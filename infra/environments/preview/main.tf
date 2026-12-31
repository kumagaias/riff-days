terraform {
  required_version = ">= 1.11"
  backend "s3" {
    bucket       = "riffdays-preview-tfstate"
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
      Environment = "preview"
      ManagedBy   = "terraform"
      Agent       = "shared"
    }
  }
}

module "recordings" {
  source          = "../../modules/recordings"
  environment     = "preview"
  allowed_origins = ["https://preview-batq--riffdays.amplify.app"]
}

output "bucket_name" {
  value = module.recordings.bucket_name
}

output "origin" {
  value = module.recordings.origin
}
