import { Body, Controller, Get, Param, Patch, Post, Query, Req } from '@nestjs/common';
import { Roles } from '../auth/auth.guard';
import { Page } from '../common/page';
import { NewStaff, UserEdit, UserId } from './user.dto';
import { UsersService } from './users.service';

// The whole controller is for admins only
@Controller('users')
@Roles('ADMIN')
export class UsersController {
  constructor(private users: UsersService) {}

  @Get()
  list(@Query() page: Page) {
    return this.users.list(page);
  }

  @Get('audit')
  audit(@Query() page: Page) {
    return this.users.auditLog(page);
  }

  @Post()
  add(@Req() req: { user: { id: number } }, @Body() { email }: NewStaff) {
    return this.users.add(req.user.id, email);
  }

  @Patch(':id')
  update(@Req() req: { user: { id: number } }, @Param() { id }: UserId, @Body() changes: UserEdit) {
    return this.users.update(req.user.id, id, changes);
  }
}
