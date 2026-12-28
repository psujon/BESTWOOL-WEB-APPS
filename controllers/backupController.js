const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');
const { prisma } = require('../db');

const backupDir = path.join(__dirname, '../backups');

// Auto-resolve mysqldump / mysql binary across XAMPP Windows & Linux servers
function resolveMysqlBin(binName) {
  const exeName = process.platform === 'win32' ? `${binName}.exe` : binName;
  const candidates = [
    process.env.MYSQL_BIN_DIR ? path.join(process.env.MYSQL_BIN_DIR, exeName) : null,
    path.join('F:\\xampp\\mysql\\bin', exeName),
    path.join('C:\\xampp\\mysql\\bin', exeName),
    path.join('D:\\xampp\\mysql\\bin', exeName),
    path.join('E:\\xampp\\mysql\\bin', exeName)
  ].filter(Boolean);

  for (const fullPath of candidates) {
    if (fs.existsSync(fullPath)) {
      return fullPath;
    }
  }
  return binName; // Fallback to system PATH
}

function getDbConfig() {
  let host = process.env.DB_HOST || 'localhost';
  let port = process.env.DB_PORT || '3306';
  let user = process.env.DB_USER || 'root';
  let password = process.env.DB_PASS !== undefined ? process.env.DB_PASS : '';
  let database = process.env.DB_NAME || 'production_pro_bw_db';

  // Fallback parse from DATABASE_URL if DB_NAME wasn't explicitly set
  if (!process.env.DB_NAME && process.env.DATABASE_URL) {
    try {
      const u = new URL(process.env.DATABASE_URL);
      host = u.hostname || host;
      port = u.port || port;
      user = decodeURIComponent(u.username || user);
      password = decodeURIComponent(u.password || password);
      database = u.pathname.replace(/^\//, '') || database;
    } catch (_) {}
  }

  return { host, port: String(port), user, password, database };
}

exports.getAll = async (req, res) => {
  try {
    const history = await prisma.backupHistory.findMany({
      orderBy: { id: 'desc' }
    });
    res.json(history);
  } catch (err) {
    console.error('Error fetching backup history:', err);
    res.status(500).json({ message: 'Internal Server Error' });
  }
};

exports.create = async (req, res) => {
  const userId = req.user ? req.user.id : null;
  let filePath = null;

  try {
    await fs.promises.mkdir(backupDir, { recursive: true });

    const { host, port, user, password, database } = getDbConfig();
    const mysqldumpBin = resolveMysqlBin('mysqldump');

    const now = new Date();
    const dateStr = now.toISOString().replace(/T/, '_').replace(/\..+/, '').replace(/:/g, '-');
    const filename = `${database}_full_backup_${dateStr}.sql`;
    filePath = path.join(backupDir, filename);

    const args = [
      '-h', host,
      '-P', port,
      '-u', user,
      '--single-transaction',
      '--quick',
      '--routines',
      '--triggers',
      '--add-drop-table',
      '--default-character-set=utf8mb4',
      database
    ];

    const childEnv = { ...process.env };
    if (password) {
      childEnv.MYSQL_PWD = password;
    } else {
      delete childEnv.MYSQL_PWD;
    }

    await new Promise((resolve, reject) => {
      const writeStream = fs.createWriteStream(filePath, { encoding: 'utf8' });
      const child = spawn(mysqldumpBin, args, { env: childEnv });

      let stderrOutput = '';
      let settled = false;

      const fail = (err) => {
        if (settled) return;
        settled = true;
        writeStream.destroy();
        try { child.kill(); } catch (_) {}
        reject(err);
      };

      child.stderr.on('data', (chunk) => {
        stderrOutput += chunk.toString();
      });

      child.on('error', (err) => {
        fail(new Error(`mysqldump চালু করা যায়নি (${mysqldumpBin}): ${err.message}`));
      });

      writeStream.on('error', (err) => {
        fail(new Error(`ব্যাকআপ ফাইল লিখতে সমস্যা হয়েছে: ${err.message}`));
      });

      child.stdout.pipe(writeStream);

      let processExited = false;
      let processCode = null;
      let streamFinished = false;

      const checkDone = () => {
        if (settled || !processExited || !streamFinished) return;
        settled = true;
        if (processCode === 0) {
          resolve();
        } else {
          reject(new Error(`mysqldump ত্রুটি (code ${processCode}): ${stderrOutput.trim() || 'Unknown error'}`));
        }
      };

      child.on('close', (code) => {
        processExited = true;
        processCode = code;
        checkDone();
      });

      writeStream.on('finish', () => {
        streamFinished = true;
        checkDone();
      });
    });

    const stats = await fs.promises.stat(filePath);
    const sizeInBytes = stats.size;
    const sizeFormatted = sizeInBytes > 1024 * 1024
      ? `${(sizeInBytes / (1024 * 1024)).toFixed(2)} MB`
      : `${(sizeInBytes / 1024).toFixed(1)} KB`;

    const backup = await prisma.backupHistory.create({
      data: {
        backup_name: filename,
        status: 'Success',
        file_size: sizeFormatted,
        processed_by: userId,
        processed_date: new Date()
      }
    });

    res.json({
      message: 'সম্পূর্ণ ডাটাবেজ, টেবিল স্ট্রাকচার ও ডাটাসহ ফুল ব্যাকআপ সফলভাবে সম্পন্ন হয়েছে!',
      backup: {
        id: backup.id,
        backup_name: backup.backup_name,
        backup_date: backup.backup_date,
        status: backup.status,
        file_size: backup.file_size,
        filePath
      }
    });
  } catch (err) {
    // Clean up incomplete/empty backup file on failure
    if (filePath) {
      try { await fs.promises.unlink(filePath); } catch (_) {}
    }
    console.error('Full database backup creation error:', err);
    res.status(500).json({ message: err.message });
  }
};

exports.download = async (req, res) => {
  const safeName = path.basename(req.params.filename || '');
  const filePath = path.join(backupDir, safeName);

  try {
    await fs.promises.access(filePath, fs.constants.R_OK);
  } catch (_) {
    return res.status(404).json({ message: 'Backup file not found on server' });
  }

  res.download(filePath, safeName);
};

exports.restore = async (req, res) => {
  const safeName = path.basename(req.params.filename || '');
  const filePath = path.join(backupDir, safeName);

  try {
    await fs.promises.access(filePath, fs.constants.R_OK);
  } catch (_) {
    return res.status(404).json({ message: 'ব্যাকআপ ফাইলটি সার্ভারে পাওয়া যায়নি' });
  }

  try {
    const { host, port, user, password, database } = getDbConfig();
    const mysqlBin = resolveMysqlBin('mysql');

    const args = [
      '-h', host,
      '-P', port,
      '-u', user,
      '--default-character-set=utf8mb4',
      database
    ];

    const childEnv = { ...process.env };
    if (password) {
      childEnv.MYSQL_PWD = password;
    } else {
      delete childEnv.MYSQL_PWD;
    }

    await new Promise((resolve, reject) => {
      const readStream = fs.createReadStream(filePath);
      const child = spawn(mysqlBin, args, { env: childEnv });

      let stderrOutput = '';
      let settled = false;

      const fail = (err) => {
        if (settled) return;
        settled = true;
        readStream.destroy();
        try { child.kill(); } catch (_) {}
        reject(err);
      };

      child.stderr.on('data', (chunk) => {
        stderrOutput += chunk.toString();
      });

      child.on('error', (err) => {
        fail(new Error(`mysql চালু করা যায়নি (${mysqlBin}): ${err.message}`));
      });

      readStream.on('error', (err) => {
        fail(new Error(`ব্যাকআপ ফাইল পড়তে সমস্যা হয়েছে: ${err.message}`));
      });

      child.stdin.on('error', (err) => {
        // EPIPE can happen if mysql exits early with an error; let close handler report stderr
        if (err.code !== 'EPIPE') fail(err);
      });

      readStream.pipe(child.stdin);

      child.on('close', (code) => {
        if (settled) return;
        settled = true;
        if (code === 0) {
          resolve();
        } else {
          reject(new Error(`mysql restore ত্রুটি (code ${code}): ${stderrOutput.trim() || 'Unknown error'}`));
        }
      });
    });

    res.json({ message: `"${safeName}" ব্যাকআপ ডাটাবেজে সফলভাবে রিস্টোর করা হয়েছে!` });
  } catch (err) {
    console.error('Database restore error:', err);
    res.status(500).json({ message: `রিস্টোর ব্যর্থ হয়েছে: ${err.message}` });
  }
};
