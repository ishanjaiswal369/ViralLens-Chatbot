// All database queries about users live here.
import { User } from '../models/User.js';

export class UserRepository {
  create(email: string, passwordHash: string) {
    return User.query().insert({ email, password_hash: passwordHash });
  }

  findByEmail(email: string) {
    return User.query().findOne({ email });
  }

  findById(id: string) {
    return User.query().findById(id);
  }
}
