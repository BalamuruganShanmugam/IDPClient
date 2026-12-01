#!groovy

node('EJ2Node24') {
    timeout(time:90){
    try {
        deleteDir()

        stage('Import') {
            git url: 'https://gitea.syncfusion.com/essential-studio/ej2-groovy-scripts.git', branch: 'master', credentialsId: env.GiteaCredentialID;
            shared = load 'src/shared.groovy'
        }

        stage('Checkout') {
            checkout scm
        }

        stage('Validation') {
            shared.getProjectDetails()
            shared.gitlabCommitStatus('running')
        }
        
        if(shared.checkCommitMessage()) {
            stage('Install') {
                sh 'npm install'
            }

            stage('Compile') {
                echo 'Proceeding to compile with TypeScript and Vite'
                sh 'npx gulp ci-compile'
                echo 'Compile complete'
            }

            // stage('Test') {
            //    sh 'npm run test:run'
            //}

            stage('Publish') {
                echo 'Proceeding to publish'
                shared.publish()
                echo 'Publish completed'
            }

            stage('Post Publish') {
                echo 'Proceeding to post publish'
                shared.postPublish()
                echo 'Post publish completed'
            }

            stage('Trigger') {
                if (shared.isProtectedBranch()){
                    node('ej2-master') {
                        sh "node /usr/lib/github-webhook/trigger-ci.js ${env.githubSourceBranch}"
                    }
                }
            }
        }

        shared.gitlabCommitStatus('success')
    }
    catch(Exception e) {
        shared.throwError(e)
    }
    }
}
