import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from './user.entity';
import { UsersService } from './users.service';

@Module({
  imports: [
    // Register the User entity with TypeORM for this module
    // This makes the UserRepository available for injection
    TypeOrmModule.forFeature([User]),
  ],
  providers: [UsersService],
  // Export so AuthModule can inject UsersService
  exports: [UsersService],
})
export class UsersModule {}
