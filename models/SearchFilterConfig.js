// models/SearchFilterConfig.js
import mongoose from 'mongoose';
import { applyMongoPlugin } from '../config/mongoPlugin.js';

const searchFilterConfigSchema = new mongoose.Schema({
  key: {
    type: String,
    default: 'default',
    unique: true,
  },
  enableSubAreaFilter: {
    type: Boolean,
    default: true,
  },
  enableTownshipFilter: {
    type: Boolean,
    default: true,
  },
  enableBhkFilter: {
    type: Boolean,
    default: true,
  },
  enableFurnishingFilter: {
    type: Boolean,
    default: true,
  },
  sortAlphabetically: {
    type: Boolean,
    default: true,
  },
  bhkOptions: {
    type: [String],
    default: ['1 BHK', '2 BHK', '3 BHK', '4 BHK', '4+ BHK'],
  },
  furnishingOptions: {
    type: [String],
    default: ['Furnished', 'Non-furnished', 'Semi-furnished'],
  },
}, {
  timestamps: true,
  collection: 'search_filter_configs',
});

applyMongoPlugin(searchFilterConfigSchema);

const SearchFilterConfig =
  mongoose.models.SearchFilterConfig || mongoose.model('SearchFilterConfig', searchFilterConfigSchema);

export default SearchFilterConfig;
