// controllers/filterConfigController.js
import SearchFilterConfig from '../models/SearchFilterConfig.js';

const DEFAULT_CONFIG = {
  key: 'default',
  enableSubAreaFilter: true,
  enableTownshipFilter: true,
  enableBhkFilter: true,
  enableFurnishingFilter: true,
  sortAlphabetically: true,
  bhkOptions: ['1 BHK', '2 BHK', '3 BHK', '4 BHK', '4+ BHK'],
  furnishingOptions: ['Furnished', 'Non-furnished', 'Semi-furnished'],
};

const sortAlpha = (arr = []) =>
  [...new Set(arr.map((s) => String(s).trim()).filter(Boolean))].sort((a, b) =>
    a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })
  );

async function getOrCreateConfig() {
  let cfg = await SearchFilterConfig.findOne({ key: 'default' });
  if (!cfg) {
    cfg = await SearchFilterConfig.create(DEFAULT_CONFIG);
  }
  return cfg;
}

// GET /api/filters & GET /api/admin/filters
export const getFilterConfig = async (req, res) => {
  try {
    const cfg = await getOrCreateConfig();
    const obj = typeof cfg.toJSON === 'function' ? cfg.toJSON() : { ...cfg };

    if (obj.sortAlphabetically !== false) {
      obj.bhkOptions = sortAlpha(obj.bhkOptions || DEFAULT_CONFIG.bhkOptions);
      obj.furnishingOptions = sortAlpha(obj.furnishingOptions || DEFAULT_CONFIG.furnishingOptions);
    }

    res.json({
      success: true,
      config: obj,
    });
  } catch (error) {
    console.error('Error fetching filter config:', error);
    res.status(500).json({ success: false, message: 'Failed to load filter configuration' });
  }
};

// PUT /api/admin/filters
export const updateFilterConfig = async (req, res) => {
  try {
    const cfg = await getOrCreateConfig();
    const {
      enableSubAreaFilter,
      enableTownshipFilter,
      enableBhkFilter,
      enableFurnishingFilter,
      sortAlphabetically,
      bhkOptions,
      furnishingOptions,
    } = req.body;

    if (enableSubAreaFilter !== undefined) cfg.enableSubAreaFilter = Boolean(enableSubAreaFilter);
    if (enableTownshipFilter !== undefined) cfg.enableTownshipFilter = Boolean(enableTownshipFilter);
    if (enableBhkFilter !== undefined) cfg.enableBhkFilter = Boolean(enableBhkFilter);
    if (enableFurnishingFilter !== undefined) cfg.enableFurnishingFilter = Boolean(enableFurnishingFilter);
    if (sortAlphabetically !== undefined) cfg.sortAlphabetically = Boolean(sortAlphabetically);

    if (bhkOptions !== undefined) {
      const list = Array.isArray(bhkOptions)
        ? bhkOptions
        : String(bhkOptions).split(',');
      cfg.bhkOptions = sortAlpha(list);
    }

    if (furnishingOptions !== undefined) {
      const list = Array.isArray(furnishingOptions)
        ? furnishingOptions
        : String(furnishingOptions).split(',');
      cfg.furnishingOptions = sortAlpha(list);
    }

    await cfg.save();

    res.json({
      success: true,
      message: 'Search filters configuration updated successfully!',
      config: cfg,
    });
  } catch (error) {
    console.error('Error updating filter config:', error);
    res.status(500).json({ success: false, message: 'Failed to update filter configuration', error: error.message });
  }
};
