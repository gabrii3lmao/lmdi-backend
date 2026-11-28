import { singleton } from "tsyringe";
import SuapConnection, { type ISuapConnection } from "./SuapConnection.model.js";

@singleton()
export class SuapRepository {
  async findByTeacherId(teacherId: string): Promise<ISuapConnection | null> {
    return SuapConnection.findOne({ teacherId });
  }

  async upsertConnection(
    teacherId: string,
    data: { suapUsername: string; refreshTokenEnc: string },
  ): Promise<ISuapConnection> {
    const connection = await SuapConnection.findOneAndUpdate(
      { teacherId },
      { $set: data },
      { upsert: true, returnDocument: "after", setDefaultsOnInsert: true },
    );

    return connection!;
  }

  async touchLastSync(teacherId: string): Promise<void> {
    await SuapConnection.updateOne(
      { teacherId },
      { $set: { lastSyncAt: new Date() } },
    );
  }

  async deleteByTeacherId(teacherId: string): Promise<void> {
    await SuapConnection.deleteOne({ teacherId });
  }
}
