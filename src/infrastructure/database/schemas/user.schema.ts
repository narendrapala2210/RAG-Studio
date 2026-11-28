import { Document, Schema, model } from 'mongoose';

export interface IUserDocument extends Document {
  userId: string;
  username: string;
  email: string;
  displayName: string;
  passwordHash: string;
  salt: string;
  createdAt: Date;
  lastLoginAt: Date;
}

const userSchema = new Schema<IUserDocument>(
  {
    userId: { type: String, required: true, unique: true, index: true },
    username: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    displayName: { type: String, required: true, trim: true },
    passwordHash: { type: String, required: true },
    salt: { type: String, required: true },
    lastLoginAt: { type: Date, default: Date.now },
  },
  {
    timestamps: true,
    collection: 'users',
  }
);

export const UserModel = model<IUserDocument>('User', userSchema);
