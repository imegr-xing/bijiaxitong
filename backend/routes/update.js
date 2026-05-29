const express = require('express');
const router = express.Router();
const { execSync, exec } = require('child_process');
const path = require('path');
const fs = require('fs');

const projectDir = path.join(__dirname, '../../');

router.get('/check', (req, res) => {
  try {
    // 获取本地最新 commit
    const local = execSync('git log --oneline -1', { cwd: projectDir }).toString().trim();

    // 获取远程最新 commit
    execSync('git fetch', { cwd: projectDir });
    const remote = execSync('git log origin/main -1 --oneline', { cwd: projectDir }).toString().trim();

    const needUpdate = local !== remote;
    
    // 获取本地版本号（commit 前7位）
    const localHash = local.split(' ')[0];
    const remoteHash = remote.split(' ')[0];

    res.json({
      success: true,
      needUpdate,
      localVersion: localHash,
      remoteVersion: remoteHash,
      localMessage: local,
      remoteMessage: remote
    });
  } catch (e) {
    // 可能不是 git 仓库或者没有网络
    res.json({
      success: false,
      needUpdate: false,
      error: e.message,
      localVersion: 'unknown'
    });
  }
});

router.post('/do', (req, res) => {
  try {
    // 1. git pull
    const pullResult = execSync('git pull origin main', { cwd: projectDir }).toString();
    
    // 2. npm install
    const npmResult = execSync('npm install', { cwd: path.join(projectDir, 'backend') }).toString();

    // 3. 返回结果
    res.json({
      success: true,
      message: '更新成功！服务器即将重启...',
      pullResult: pullResult.trim(),
      npmResult: npmResult.trim()
    });

    // 4. 服务器重启（延迟1秒后）
    setTimeout(() => {
      const batPath = path.join(projectDir, '启动系统.bat');
      if (fs.existsSync(batPath)) {
        exec(`start "" "${batPath}"`, { detached: true }, () => {
          process.exit(0);
        });
      } else {
        // 没有启动脚本，直接重启
        const serverPath = path.join(projectDir, 'backend', 'server.js');
        exec(`start /B node "${serverPath}"`, { detached: true }, () => {
          process.exit(0);
        });
      }
    }, 1000);

  } catch (e) {
    res.status(500).json({
      success: false,
      message: '更新失败: ' + (e.stderr || e.message || '未知错误'),
      error: e.message
    });
  }
});

module.exports = router;
