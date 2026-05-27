#!/bin/bash
# deploy.sh
# Script to deploy PlanForge to Railway using token

TOKEN=${RAILWAY_TOKEN}
OPENAI_KEY=${OPENAI_API_KEY}

if [ -z "$TOKEN" ]; then
    echo -e "\e[33mNo Railway token found.\e[0m"
    read -p "Enter your Railway Token (PAT/Project Token): " TOKEN
fi

if [ -z "$TOKEN" ]; then
    echo -e "\e[31mError: Railway token is required.\e[0m"
    exit 1
fi

export RAILWAY_TOKEN="$TOKEN"

if [ -n "$OPENAI_KEY" ]; then
    echo "Setting OPENAI_API_KEY..."
    export OPENAI_API_KEY="$OPENAI_KEY"
fi

echo -e "\e[36mLinking project...\e[0m"
railway link --project 61250b2e-42b9-4e39-938e-587bd6e3deb7

echo -e "\e[36mEnsuring Postgres database service exists...\e[0m"
railway add -d postgres

if [ -n "$OPENAI_KEY" ]; then
    railway variables set OPENAI_API_KEY="$OPENAI_KEY"
fi

echo -e "\e[32mDeploying Backend (planforge-api)...\e[0m"
cd planforge-api
railway up --service planforge-api
cd ..

echo -e "\e[32mDeploying Frontend (planforge-ui)...\e[0m"
cd planforge-ui
railway up --service planforge-ui
cd ..

echo -e "\e[32mDeployment complete!\e[0m"
