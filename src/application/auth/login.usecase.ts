import { UnauthorizedError, ValidationError } from '../../core/errors';
import { IUserRepository, SafeUser } from '../../domain';
import { cryptoService } from '../../services/auth/crypto.auth';
import { mongoUserRepository } from '../../infrastructure/repositories';

export interface LoginDTO {
  identifier: string;
  password: string;
}

export class LoginUseCase {
  constructor(private userRepo: IUserRepository = mongoUserRepository) {}

  async execute(dto: LoginDTO): Promise<{ user: SafeUser; token: string }> {
    if (!dto.identifier || !dto.password) {
      throw new ValidationError('Identifier and password are required');
    }

    const isEmail = dto.identifier.includes('@');
    const userRecord = isEmail
      ? await this.userRepo.findByEmail(dto.identifier)
      : await this.userRepo.findByUsername(dto.identifier);

    if (!userRecord) {
      throw new UnauthorizedError('Invalid username/email or password.');
    }

    const isValid = cryptoService.verifyPassword(
      dto.password,
      userRecord.passwordHash,
      userRecord.salt
    );

    if (!isValid) {
      throw new UnauthorizedError('Invalid username/email or password.');
    }

    await this.userRepo.updateLastLogin(userRecord.id);
    const user = this.userRepo.toSafeUser(userRecord);

    const token = cryptoService.signToken({
      userId: user.id,
      username: user.username,
      email: user.email,
    });

    return { user, token };
  }
}

export const loginUseCase = new LoginUseCase();
