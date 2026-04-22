import {
  IsEmail,
  IsString,
  MinLength,
  IsEnum,
  IsOptional,
  IsPhoneNumber,
} from 'class-validator';
import { UserRole } from '../enums';

/**
 * DTO = Data Transfer Object
 * class-validator decorators validate incoming request bodies
 * class-transformer transforms plain JSON into class instances
 */

/**
 * Register a new user (rider or driver)
 * POST /api/v1/auth/register
 */
export class RegisterDto {
  @IsString()
  firstName: string;

  @IsString()
  lastName: string;

  @IsEmail({}, { message: 'Please provide a valid email address' })
  email: string;

  @IsString()
  @MinLength(8, { message: 'Password must be at least 8 characters' })
  password: string;

  @IsEnum(UserRole, { message: 'Role must be either rider or driver' })
  role: UserRole;

  @IsOptional()
  @IsPhoneNumber(null, { message: 'Please provide a valid phone number' })
  phone?: string;
}

/**
 * Login with email and password
 * POST /api/v1/auth/login
 */
export class LoginDto {
  @IsEmail()
  email: string;

  @IsString()
  @MinLength(1)
  password: string;
}

/**
 * Response shape after successful login/register
 * The accessToken is a JWT the client stores and sends in Authorization header
 */
export class AuthResponseDto {
  accessToken: string;
  user: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    role: UserRole;
  };
}
