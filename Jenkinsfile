// Pipeline W10 (qualidade e release). Artefato revisável: ainda não há
// Jenkins/host de deploy provisionado — os TODO abaixo são explícitos e
// nenhum estágio finge publicar em produção.
pipeline {
    agent any // TODO(João): label do agente Linux com Node 24 (ex.: 'linux-node24')

    options {
        timestamps()
        disableConcurrentBuilds()
        timeout(time: 30, unit: 'MINUTES')
    }

    environment {
        CI = 'true'
        // TODO(João): domínio/host reais quando existirem (deploy e TLS).
        // DEPLOY_HOST = ''
        // DEPLOY_PATH = ''
    }

    stages {
        stage('Checkout') {
            steps { checkout scm }
        }
        stage('Dependências') {
            steps { sh 'node --version && npm --version && npm ci' }
        }
        stage('Lint e formato') {
            steps { sh 'npm run lint && npm run format:check' }
        }
        stage('Unitários e cobertura') {
            steps { sh 'npm run test:coverage' }
            post {
                always { archiveArtifacts artifacts: 'coverage/**', allowEmptyArchive: true }
            }
        }
        stage('SCA e segredos') {
            steps {
                // Falha em vulnerabilidade alta/crítica sem exceção formal.
                sh 'npm audit --audit-level=high'
                sh '''
                    if grep -rnE "(api[_-]?key|secret|password)[[:space:]]*[:=][[:space:]]*['\\"][^'\\"]{8,}['\\"]|-----BEGIN|AKIA[0-9A-Z]{16}|ghp_[A-Za-z0-9]{20,}" src e2e; then
                        echo "Possível segredo no código-fonte" >&2
                        exit 1
                    fi
                '''
            }
        }
        stage('Build de produção (budgets)') {
            steps { sh 'npm run build:prod' }
            post {
                success { archiveArtifacts artifacts: 'dist/frontend/browser/**', fingerprint: true }
            }
        }
        stage('E2E e acessibilidade') {
            steps {
                sh 'npx playwright install --with-deps chromium'
                sh 'npm run e2e'
            }
            post {
                always { archiveArtifacts artifacts: 'test-results/**', allowEmptyArchive: true }
            }
        }
        // stage('Deploy') {
        //     TODO(João): só habilitar com domínio, TLS, Nginx e host reais.
        //     Publicar dist/frontend/browser com cache immutable nos assets
        //     com hash e no-cache no index.html (ver README, seção W10).
        // }
    }
}
