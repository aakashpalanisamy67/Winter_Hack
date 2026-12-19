# Start Winter_Hack on Windows

**Secret Santa, Sorted · PowerShell**

Open three PowerShell tabs. Run one block per tab in order and keep each tab open. These commands use your current project location. If you move the folder, update the path in each block.

On a new computer, complete [first-time setup](#first-time-setup) first.

## Daily startup

### 1. Start DynamoDB Local

```powershell
Set-Location "C:\Users\barat\Desktop\New folder (4)\Winter_Hack"
.\start-dynamodb.ps1
```

Wait for the database to start on port 8000. A quiet terminal is normal. If the database is already running, skip this step.

### 2. Start the Python backend

```powershell
Set-Location "C:\Users\barat\Desktop\New folder (4)\Winter_Hack"
.\.venv\Scripts\python.exe local.py
```

The backend listens on port 8787 and creates the Records table if needed. You can run the virtual environment's Python directly without activating it.

### 3. Start the React frontend

```powershell
Set-Location "C:\Users\barat\Desktop\New folder (4)\Winter_Hack"
npm.cmd --prefix frontend run dev
```

Open **[http://localhost:5173](http://localhost:5173)**. Use this exact address for the default local sign-in configuration. Use a disposable test account.

## Stop the project

Press **Ctrl + C** in the frontend tab, then the backend tab, then the database tab. Closing the browser alone leaves the servers running. Your local database persists between restarts.

## First-time setup

The project recommends Java JDK 21, Python 3.12, Node.js 24 and npm. Check the installed versions in PowerShell.

```powershell
java -version
python --version
node --version
npm.cmd --version
```

The project launcher expects DynamoDB Local v2. Follow the [local setup guide](SETUP_GUIDE.md) if the following command returns False.

```powershell
Test-Path "$env:LOCALAPPDATA\WinterHack\DynamoDBLocal\DynamoDBLocal.jar"
```

Install dependencies once, with the servers stopped.

```powershell
Set-Location "C:\Users\barat\Desktop\New folder (4)\Winter_Hack"
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-local.txt
npm.cmd --prefix frontend ci
```

Leave VITE_POOL, VITE_CLIENT and VITE_API unset for local development. No AWS credentials are needed. Return to [daily startup](#daily-startup).

## Troubleshooting

Run this in a spare PowerShell tab to see which services are listening.

```powershell
Get-NetTCPConnection -State Listen -LocalPort 8000,8787,5173 -ErrorAction SilentlyContinue |
    Select-Object LocalAddress, LocalPort, OwningProcess
```

| Symptom | What to do |
|---|---|
| Vite reports another development process | Open the URL in the message. To restart, press Ctrl + C in the original Vite terminal first. |
| DynamoDB Local unavailable | Check that port 8000 is listening and the JAR check returns True. Start the database before restarting the backend. |
| The page opens but sign-in fails | Check port 8787 and open http://localhost:5173. The backend checks the browser origin. |
| A file or command cannot be found | Confirm you are in Winter_Hack, where local.py and the frontend folder are located. Check the first-time setup steps. |
| Port 8000 or 8787 is already in use | Check the owning process before starting another copy. Reuse the service if it belongs to this project. |
