import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { hash } from 'bcryptjs';
import { randomBytes } from 'node:crypto';
import { AuthService } from '../auth/auth.service';
import { lockAdmins, requireAnAdmin } from '../common/admins';
import { audit } from '../common/audit';
import type { Page } from '../common/page';
import { PrismaService } from '../database/prisma.service';
import type { UserEdit } from './user.dto';

// Never select the password hash
const fields = { id: true, email: true, role: true, disabled: true, emailVerified: true } as const;

@Injectable()
export class UsersService {
  private log = new Logger('Users');

  constructor(
    private db: PrismaService,
    private auth: AuthService,
  ) {}

  async list({ page, limit }: Page) {
    const rows = await this.db.user.findMany({
      select: fields,
      orderBy: { id: 'asc' },
      skip: (page - 1) * limit,
      take: limit + 1,
    });
    return { items: rows.slice(0, limit), hasMore: rows.length > limit };
  }

  // The only way to a new account. It starts as staff, and works after the person opens the link and chooses a password
  async add(adminId: number, typed: string) {
    const email = typed.toLowerCase();
    this.auth.refuseReserved(email);
    const password = await hash(randomBytes(32).toString('hex'), 12);
    const user = await this.db.$transaction(async (tx) => {
      const added = await tx.user.create({ data: { email, password, role: 'STAFF' }, select: fields });
      await audit(tx, 'user.added', adminId, added.id);
      return added;
    });
    await this.auth.invite(user);
    this.log.log(`user=${user.id} added by admin=${adminId}`);
    return user;
  }

  // Newest first
  async auditLog({ page, limit }: Page) {
    const rows = await this.db.auditLog.findMany({
      orderBy: { id: 'desc' },
      skip: (page - 1) * limit,
      take: limit + 1,
    });
    const actors = await this.db.user.findMany({
      where: { id: { in: rows.map((entry) => entry.actorId) } },
      select: { id: true, email: true },
    });
    const emails = new Map(actors.map((user) => [user.id, user.email]));
    const items = rows.slice(0, limit).map((entry) => ({ ...entry, actorEmail: emails.get(entry.actorId) ?? null }));
    return { items, hasMore: rows.length > limit };
  }

  async update(adminId: number, id: number, { role, disabled }: UserEdit) {
    // Stops an admin from locking themselves out
    if (id === adminId) throw new BadRequestException('You cannot change your own account here');
    const target = await this.db.user.findUnique({ where: { id }, select: { email: true } });
    if (target?.email.endsWith('@deleted.invalid')) throw new BadRequestException('This account was deleted');
    // The change and its audit entry are saved together, or not at all
    const user = await this.db.$transaction(async (tx) => {
      await lockAdmins(tx);
      const changed = await tx.user.update({
        where: { id },
        // Disabling also ends the user's sessions for good
        data: { role, disabled, ...(disabled && { tokenVersion: { increment: 1 } }) },
        select: fields,
      });
      await requireAnAdmin(tx);
      await audit(tx, `user.changed role=${changed.role} disabled=${changed.disabled}`, adminId, id);
      return changed;
    });
    this.log.log(`user=${id} changed by admin=${adminId} role=${user.role} disabled=${user.disabled}`);
    return user;
  }
}
