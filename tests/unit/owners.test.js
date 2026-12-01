// With no owner settings at all (as on Vercel today), Mostafa and Youssef are the owners.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadConfig } from '../../server/config.js';
import { FileStore } from '../../server/store/index.js';
import { Users } from '../../server/users.js';

describe('default owners', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bdos-owners-'));
  const { cfg } = loadConfig({ BDOS_SETUP_PASSWORD: 'the-setup-password', BDOS_DATA_DIR: dir });
  const users = new Users(new FileStore(dir), cfg);

  it('asks m.serag@theboardconsulting.com to set up an owner account, and then signs him in', async () => {
    await expect(users.login('m.serag@theboardconsulting.com', 'anything-at-all')).rejects.toMatchObject({ status: 409, extra: { setup: true } });
    const u = await users.setupOwner({ email: 'M.Serag@TheBoardConsulting.com', name: 'Mostafa Serag', setupPassword: 'the-setup-password', password: 'mostafa-own-pass' });
    expect(u).toMatchObject({ email: 'm.serag@theboardconsulting.com', name: 'Mostafa Serag', role: 'owner' });
    expect(await users.login('m.serag@theboardconsulting.com', 'mostafa-own-pass')).toMatchObject({ role: 'owner' });
  });

  it('treats Youssef as an owner too, and the old mostafa.serag@ address as nobody', async () => {
    await expect(users.login('y.otuzbir@theboardconsulting.com', 'x-x-x-x-x-x')).rejects.toMatchObject({ status: 409 });
    await expect(users.login('mostafa.serag@theboardconsulting.com', 'x-x-x-x-x-x')).rejects.toMatchObject({ status: 401 });
    fs.rmSync(dir, { recursive: true, force: true });
  });
});
