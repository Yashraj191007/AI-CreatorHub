import mongoose, { Schema, Document } from 'mongoose';
import bcrypt from 'bcryptjs';

export interface IUser extends Document {
  _id: mongoose.Types.ObjectId;
  name: string;
  username?: string;
  email: string;
  password?: string;
  role: 'USER' | 'ADMIN';
  status: 'active' | 'disabled';
  bio?: string;
  avatar?: string;
  authProvider?: 'local' | 'google' | 'github';
  googleId?: string;
  githubId?: string;
  socialHandles?: {
    twitter?: string;
    instagram?: string;
    youtube?: string;
    linkedin?: string;
  };
  createdAt: Date;
  updatedAt: Date;
  comparePassword(candidatePassword: string): Promise<boolean>;
}

const UserSchema = new Schema<IUser>(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      maxlength: [100, 'Name cannot exceed 100 characters'],
    },
    username: {
      type: String,
      trim: true,
      maxlength: [50, 'Username cannot exceed 50 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    password: {
      type: String,
      required: function (this: IUser) {
        return !this.googleId && !this.githubId && (!this.authProvider || this.authProvider === 'local');
      },
      minlength: [6, 'Password must be at least 6 characters'],
      select: false,
    },
    authProvider: {
      type: String,
      enum: ['local', 'google', 'github'],
      default: 'local',
      index: true,
    },
    googleId: {
      type: String,
      sparse: true,
      unique: true,
      index: true,
    },
    githubId: {
      type: String,
      sparse: true,
      index: true,
    },
    role: {
      type: String,
      enum: ['USER', 'ADMIN'],
      default: 'USER',
      index: true,
    },
    status: {
      type: String,
      enum: ['active', 'disabled'],
      default: 'active',
      index: true,
    },
    bio: {
      type: String,
      maxlength: [500, 'Bio cannot exceed 500 characters'],
      default: '',
    },
    avatar: {
      type: String,
      default: '',
    },
    socialHandles: {
      twitter: { type: String, default: '' },
      instagram: { type: String, default: '' },
      youtube: { type: String, default: '' },
      linkedin: { type: String, default: '' },
    },
  },
  {
    timestamps: true,
  }
);

UserSchema.index(
  { username: 1 },
  {
    name: 'username_partial_unique',
    unique: true,
    partialFilterExpression: { username: { $type: 'string', $gt: '' } },
  }
);

UserSchema.pre('save', async function () {
  if (typeof this.username === 'string' && this.username.trim() === '') {
    this.username = undefined;
  } else if (this.username === null) {
    this.username = undefined;
  }

  if (!this.isModified('password') || !this.password) {
    return;
  }
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
});

UserSchema.methods.comparePassword = async function (candidatePassword: string): Promise<boolean> {
  if (!this.password) return false;
  return bcrypt.compare(candidatePassword, this.password);
};

export const User = mongoose.model<IUser>('User', UserSchema);

export interface ReconcileIndexesResult {
  status: 'skipped' | 'noop' | 'migrated' | 'aborted' | 'failed';
  reason?: string;
  droppedIndexes?: string[];
  duplicateGroups?: number;
}

const USERNAME_PARTIAL_INDEX_NAME = 'username_partial_unique';

function isTargetUsernamePartialIndex(idx: Record<string, any>): boolean {
  const key = idx.key as Record<string, unknown> | undefined;
  if (!key || key.username !== 1 || Object.keys(key).length !== 1) {
    return false;
  }
  const pfe = idx.partialFilterExpression as
    | { username?: { $type?: string; $gt?: string } }
    | undefined;
  return Boolean(idx.unique) && pfe?.username?.$type === 'string' && pfe?.username?.$gt === '';
}

function isLegacyUsernameIndex(idx: Record<string, any>): boolean {
  const key = idx.key as Record<string, unknown> | undefined;
  if (!key || key.username !== 1 || Object.keys(key).length !== 1) {
    return false;
  }
  return !isTargetUsernamePartialIndex(idx);
}

/**
 * Safely reconciles legacy non-sparse/non-partial `username_1` unique indexes on `users`
 * using a preflight duplicate check and create-before-drop strategy so username uniqueness
 * is never lost and existing user documents are never modified or deleted.
 */
export async function reconcileUserIndexes(): Promise<ReconcileIndexesResult> {
  if (mongoose.connection.readyState !== 1) {
    return { status: 'skipped', reason: 'mongoose_not_connected' };
  }

  try {
    const indexes = await User.collection.indexes();
    const hasTarget = indexes.some((idx) => isTargetUsernamePartialIndex(idx));
    const legacyIndexes = indexes.filter((idx) => isLegacyUsernameIndex(idx));

    if (hasTarget && legacyIndexes.length === 0) {
      return { status: 'noop' };
    }

    if (!hasTarget) {
      const duplicates = await User.collection
        .aggregate([
          { $match: { username: { $type: 'string', $gt: '' } } },
          { $group: { _id: '$username', count: { $sum: 1 } } },
          { $match: { count: { $gt: 1 } } },
          { $limit: 5 },
        ])
        .toArray();

      if (duplicates.length > 0) {
        console.error(
          `[DB] Aborting users.username index reconciliation: found ${duplicates.length} duplicate non-empty username group(s). Legacy index preserved.`
        );
        return {
          status: 'aborted',
          reason: 'duplicate_usernames',
          duplicateGroups: duplicates.length,
        };
      }

      console.log('[DB] Creating partial unique index username_partial_unique on users collection...');
      try {
        await User.collection.createIndex(
          { username: 1 },
          {
            name: USERNAME_PARTIAL_INDEX_NAME,
            unique: true,
            partialFilterExpression: { username: { $type: 'string', $gt: '' } },
          }
        );
      } catch (createErr) {
        console.error(
          '[DB] Failed to create username_partial_unique index; legacy index preserved:',
          createErr instanceof Error ? createErr.message : 'Unknown index creation error'
        );
        return { status: 'failed', reason: 'create_index_failed' };
      }
    }

    const droppedIndexes: string[] = [];
    for (const legacyIdx of legacyIndexes) {
      if (legacyIdx.name) {
        console.log(`[DB] Dropping legacy ${legacyIdx.name} index on users collection...`);
        await User.collection.dropIndex(legacyIdx.name);
        droppedIndexes.push(legacyIdx.name);
      }
    }

    console.log(
      `[DB] Users username index reconciliation complete (dropped: ${droppedIndexes.join(', ') || 'none'}).`
    );
    return { status: 'migrated', droppedIndexes };
  } catch (err) {
    console.warn(
      '[DB] User index reconciliation failed safely:',
      err instanceof Error ? err.message : 'Unknown error'
    );
    return { status: 'failed', reason: 'unexpected_error' };
  }
}
