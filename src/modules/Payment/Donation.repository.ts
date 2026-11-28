import Donation, { type IDonation, type DonationStatus } from "./Donation.model.js";
import { singleton } from "tsyringe";

@singleton()
export class DonationRepository {
  async create(data: Partial<IDonation>): Promise<IDonation> {
    return await Donation.create(data);
  }

  async findById(id: string): Promise<IDonation | null> {
    return await Donation.findById(id);
  }

  async findByPublicId(publicId: string): Promise<IDonation | null> {
    return await Donation.findOne({ publicId });
  }

  async findByProviderChargeId(providerChargeId: string): Promise<IDonation | null> {
    return await Donation.findOne({ providerChargeId });
  }

  async findByProviderSubscriptionId(
    providerSubscriptionId: string,
  ): Promise<IDonation | null> {
    return await Donation.findOne({ providerSubscriptionId });
  }

  async updateStatus(
    id: string,
    status: DonationStatus,
  ): Promise<IDonation | null> {
    return await Donation.findByIdAndUpdate(id, { status }, { returnDocument: "after" });
  }

  async updateSubscriptionId(
    id: string,
    providerSubscriptionId: string,
  ): Promise<IDonation | null> {
    return await Donation.findByIdAndUpdate(
      id,
      { providerSubscriptionId },
      { returnDocument: "after" },
    );
  }
}
