import { ConflictError, ValidationError } from '../../core/errors';
import { IUserRepository, SafeUser } from '../../domain';
import { cryptoService } from '../../services/auth/crypto.auth';
import { mongoUserRepository } from '../../infrastructure/repositories';

export interface RegisterDTO {
  username: string;
  email: string;
  password: string;
  displayName?: string;
}

export class RegisterUseCase {
  constructor(private userRepo: IUserRepository = mongoUserRepository) { }

  async execute(dto: RegisterDTO): Promise<{ user: SafeUser; token: string }> {
    if (!dto.username || dto.username.length < 3) {
      throw new ValidationError('Username must be at least 3 characters');
    }
    if (!dto.password || dto.password.length < 6) {
      throw new ValidationError('Password must be at least 6 characters');
    }

    const existingUser = await this.userRepo.findByUsername(dto.username);
    if (existingUser) {
      throw new ConflictError(`Username '${dto.username}' is already in use.`);
    }

    const existingEmail = await this.userRepo.findByEmail(dto.email);
    if (existingEmail) {
      throw new ConflictError(`Email '${dto.email}' is already registered.`);
    }

    const { hash, salt } = cryptoService.hashPassword(dto.password);

    const user = await this.userRepo.createUser({
      username: dto.username,
      email: dto.email,
      displayName: dto.displayName,
      passwordHash: hash,
      salt,
    });

    const token = cryptoService.signToken({
      userId: user.id,
      username: user.username,
      email: user.email,
    });

    return { user, token };
  }
}

export const registerUseCase = new RegisterUseCase();
