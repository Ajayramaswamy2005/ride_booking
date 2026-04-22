import { Injectable, ConflictException, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { User } from './user.entity';
import { RegisterDto } from '@app/common';

/**
 * USERS SERVICE — Handles all user CRUD operations
 * Used internally by AuthService — not called directly from controllers
 */
@Injectable()
export class UsersService {
  constructor(
    // TypeORM repository for the User entity
    // @InjectRepository() injects the correct repository from the TypeORM module
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
  ) {}

  /**
   * Create a new user account
   *
   * Steps:
   * 1. Check if email already exists → throw 409 Conflict if so
   * 2. Hash the password with bcrypt (10 salt rounds)
   * 3. Save to PostgreSQL and return the saved user (without password)
   */
  async create(registerDto: RegisterDto): Promise<User> {
    // Check for duplicate email before attempting insert
    const existingUser = await this.userRepository.findOne({
      where: { email: registerDto.email },
    });

    if (existingUser) {
      throw new ConflictException('Email address is already registered');
    }

    // bcrypt.hash(password, saltRounds) — saltRounds=10 is the industry standard
    // Higher rounds = more secure but slower. 10-12 is the sweet spot.
    const hashedPassword = await bcrypt.hash(registerDto.password, 10);

    // Create entity instance from DTO
    const user = this.userRepository.create({
      ...registerDto,
      password: hashedPassword,
    });

    // INSERT INTO users ... — TypeORM handles the SQL
    return this.userRepository.save(user);
  }

  /**
   * Find user by email — used during login
   *
   * NOTE: We add `select: ['password']` because the password column has
   * `select: false` on the entity (excluded by default for security).
   * We need the password here to compare with the provided one.
   */
  async findByEmail(email: string): Promise<User | null> {
    return this.userRepository.findOne({
      where: { email },
      select: ['id', 'email', 'password', 'role', 'firstName', 'lastName', 'isActive'],
    });
  }

  /**
   * Find user by ID — used by JWT strategy to validate token subjects
   */
  async findById(id: string): Promise<User | null> {
    return this.userRepository.findOne({ where: { id } });
  }

  /**
   * Update the FCM/APNS push notification token
   * Called by the mobile app when the token refreshes
   */
  async updatePushToken(userId: string, token: string): Promise<void> {
    await this.userRepository.update(userId, { pushToken: token });
  }
}
