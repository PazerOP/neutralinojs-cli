'use strict'

const fs = require('fs')
const path = require('path')

// Promisified versions
const copyFile = fs.promises.copyFile
const mkdir = fs.promises.mkdir
const readdir = fs.promises.readdir
const lstat = fs.promises.lstat
const readlink = fs.promises.readlink
const symlink = fs.promises.symlink
const unlink = fs.promises.unlink
const readFile = fs.promises.readFile
const writeFile = fs.promises.writeFile
const access = fs.promises.access

// Recursive copy implementation that properly handles symlinks
async function copy(src, dest, options = {}) {
    const { overwrite = true, filter } = options

    if (filter) {
        const include = await Promise.resolve(filter(src, dest))
        if (!include) return
    }

    const srcStat = await lstat(src)

    if (srcStat.isDirectory()) {
        await mkdir(dest, { recursive: true }).catch(() => {})
        const entries = await readdir(src)
        for (const entry of entries) {
            await copy(path.join(src, entry), path.join(dest, entry), options)
        }
    } else if (srcStat.isSymbolicLink()) {
        const linkTarget = await readlink(src)
        try {
            await lstat(dest)
            if (overwrite) {
                await unlink(dest)
                await symlink(linkTarget, dest)
            }
        } catch (e) {
            if (e.code === 'ENOENT') {
                await mkdir(path.dirname(dest), { recursive: true }).catch(() => {})
                await symlink(linkTarget, dest)
            } else {
                throw e
            }
        }
    } else {
        await mkdir(path.dirname(dest), { recursive: true }).catch(() => {})
        if (overwrite) {
            await copyFile(src, dest)
        } else {
            await copyFile(src, dest, fs.constants.COPYFILE_EXCL)
        }
    }
}

function copySync(src, dest, options = {}) {
    const { overwrite = true, filter } = options

    if (filter && !filter(src, dest)) return

    const srcStat = fs.lstatSync(src)

    if (srcStat.isDirectory()) {
        fs.mkdirSync(dest, { recursive: true })
        const entries = fs.readdirSync(src)
        for (const entry of entries) {
            copySync(path.join(src, entry), path.join(dest, entry), options)
        }
    } else if (srcStat.isSymbolicLink()) {
        const linkTarget = fs.readlinkSync(src)
        try {
            fs.lstatSync(dest)
            if (overwrite) {
                fs.unlinkSync(dest)
                fs.symlinkSync(linkTarget, dest)
            }
        } catch (e) {
            if (e.code === 'ENOENT') {
                fs.mkdirSync(path.dirname(dest), { recursive: true })
                fs.symlinkSync(linkTarget, dest)
            } else {
                throw e
            }
        }
    } else {
        fs.mkdirSync(path.dirname(dest), { recursive: true })
        fs.copyFileSync(src, dest, overwrite ? 0 : fs.constants.COPYFILE_EXCL)
    }
}

function removeSync(p) {
    fs.rmSync(p, { recursive: true, force: true })
}

async function exists(p) {
    try {
        await access(p)
        return true
    } catch {
        return false
    }
}

module.exports = {
    copy,
    copySync,
    removeSync,
    existsSync: fs.existsSync,
    exists,
    mkdirSync: fs.mkdirSync,
    chmodSync: fs.chmodSync,
    readFile,
    readFileSync: fs.readFileSync,
    writeFile,
    writeFileSync: fs.writeFileSync
}
