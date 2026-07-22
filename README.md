# Fundsroom Backend

This repository contains the backend API for the Fundsroom / Mini ERP + CRM operations portal.

Tech stack
- Node.js + TypeScript
- Express
- Prisma (ORM) + PostgreSQL (update prisma datasource)
- Docker (container for ECS/Fargate)

Quickstart (local)
1. Copy .env.example -> .env and set DATABASE_URL and other vars
2. npm install
3. npm run prisma:generate
4. npm run prisma:migrate (or prisma:db:push)
5. npm run dev

Building for production
- npm run build
- docker build -t fundsroom-backend:latest .

Deployment notes (AWS ECS Fargate)
- Build and push Docker image to ECR
- Create ECS Task Definition referencing the image
- Configure service with desired vCPU/memory and autoscaling
- Use RDS (Postgres) or Amazon Aurora for the database and set DATABASE_URL via Secrets/Params
- Provide environment variables via ECS Task definition or AWS Secrets Manager

License: MIT
