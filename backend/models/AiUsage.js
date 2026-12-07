import mongoose from 'mongoose';

const aiUsageSchema = new mongoose.Schema(
  {
    scopeKey: {
      type: String,
      required: true,
      unique: true,
      index: true
    },
    count: {
      type: Number,
      default: 0,
      min: 0
    },
    expiresAt: {
      type: Date,
      required: true,
      index: { expireAfterSeconds: 0 }
    }
  },
  {
    timestamps: true
  }
);

const AiUsage = mongoose.models.AiUsage || mongoose.model('AiUsage', aiUsageSchema);
export default AiUsage;
