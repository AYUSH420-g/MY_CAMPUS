import MarketplaceItem from '../models/MarketplaceItem.js';
import { escapeRegex, parsePagination, pickFields, sanitizeDocumentContact } from '../utils/sanitize.js';

const EDITABLE_MARKETPLACE_FIELDS = [
  'title',
  'description',
  'category',
  'listingType',
  'price',
  'rentalPeriod',
  'deposit',
  'condition',
  'location',
  'images',
  'contactInfo',
  'status',
];

// @desc    Get all marketplace items with filters & search
// @route   GET /api/marketplace
// @access  Public (contact PII redacted unless authenticated)
export const getMarketplaceItems = async (req, res, next) => {
  try {
    const {
      search,
      category,
      listingType,
      condition,
      minPrice,
      maxPrice,
      status = 'active',
      sortBy = 'newest',
      page = 1,
      limit = 20,
    } = req.query;

    const query = {};

    if (status && status !== 'all') {
      query.status = status;
    }

    if (category && category !== 'All') {
      query.category = category;
    }

    if (listingType && listingType !== 'all') {
      query.listingType = listingType;
    }

    if (condition && condition !== 'all') {
      query.condition = condition;
    }

    const minNum = minPrice !== undefined && minPrice !== '' ? Number(minPrice) : null;
    const maxNum = maxPrice !== undefined && maxPrice !== '' ? Number(maxPrice) : null;
    if ((minNum !== null && !Number.isNaN(minNum)) || (maxNum !== null && !Number.isNaN(maxNum))) {
      query.price = {};
      if (minNum !== null && !Number.isNaN(minNum)) query.price.$gte = Math.max(0, minNum);
      if (maxNum !== null && !Number.isNaN(maxNum)) query.price.$lte = Math.max(0, maxNum);
    }

    if (search && String(search).trim()) {
      const safeRegex = new RegExp(escapeRegex(String(search).trim()), 'i');
      query.$or = [
        { title: safeRegex },
        { description: safeRegex },
        { location: safeRegex },
      ];
    }

    let sort = { createdAt: -1 };
    if (sortBy === 'price-asc') sort = { price: 1 };
    if (sortBy === 'price-desc') sort = { price: -1 };
    if (sortBy === 'popular') sort = { views: -1 };

    const { page: currentPage, limit: parsedLimit, skip } = parsePagination(page, limit);

    const [rawItems, total] = await Promise.all([
      MarketplaceItem.find(query)
        .populate('seller', 'name email phone avatar campus')
        .sort(sort)
        .skip(skip)
        .limit(parsedLimit),
      MarketplaceItem.countDocuments(query),
    ]);

    const isAuth = Boolean(req.user);
    const items = rawItems.map((doc) => sanitizeDocumentContact(doc, 'seller', isAuth));

    res.status(200).json({
      success: true,
      count: items.length,
      total,
      totalPages: Math.max(1, Math.ceil(total / parsedLimit)),
      currentPage,
      items,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Get single marketplace item by ID
// @route   GET /api/marketplace/:id
// @access  Public (contact PII redacted unless authenticated)
export const getMarketplaceItemById = async (req, res, next) => {
  try {
    const rawItem = await MarketplaceItem.findByIdAndUpdate(
      req.params.id,
      { $inc: { views: 1 } },
      { new: true }
    ).populate('seller', 'name email phone avatar campus createdAt');

    if (!rawItem) {
      return res.status(404).json({
        success: false,
        message: 'Marketplace item not found.',
      });
    }

    const item = sanitizeDocumentContact(rawItem, 'seller', Boolean(req.user));

    res.status(200).json({
      success: true,
      item,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Create a new marketplace listing
// @route   POST /api/marketplace
// @access  Private
export const createMarketplaceItem = async (req, res, next) => {
  try {
    const {
      title,
      description,
      category,
      listingType,
      price,
      rentalPeriod,
      deposit,
      condition,
      location,
      images,
      contactInfo,
    } = req.body;

    if (!title?.trim() || !description?.trim() || !category || price === undefined || price === '') {
      return res.status(400).json({
        success: false,
        message: 'Please provide title, description, category, and price.',
      });
    }

    const numericPrice = Number(price);
    if (Number.isNaN(numericPrice) || numericPrice < 0) {
      return res.status(400).json({
        success: false,
        message: 'Price must be a valid non-negative number.',
      });
    }

    const resolvedType = listingType === 'rent' ? 'rent' : 'buy';
    const resolvedPeriod =
      resolvedType === 'rent'
        ? rentalPeriod && rentalPeriod !== 'flat purchase'
          ? rentalPeriod
          : 'per semester'
        : 'flat purchase';

    const item = await MarketplaceItem.create({
      title: title.trim(),
      description: description.trim(),
      category,
      listingType: resolvedType,
      price: numericPrice,
      rentalPeriod: resolvedPeriod,
      deposit: resolvedType === 'rent' ? Math.max(0, Number(deposit) || 0) : 0,
      condition: condition || 'Gently Used',
      location: location?.trim() || 'Central Foyer / SAC',
      campus: req.user.campus || 'Dhirubhai Ambani University',
      images:
        Array.isArray(images) && images.filter(Boolean).length > 0
          ? images.filter(Boolean).slice(0, 5)
          : ['https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?auto=format&fit=crop&w=600&q=80'],
      contactInfo: {
        email: contactInfo?.email || req.user.email,
        phone: contactInfo?.phone || req.user.phone || '',
        preferredMethod: contactInfo?.preferredMethod || 'Campus Meetup',
      },
      seller: req.user._id,
    });

    const populated = await MarketplaceItem.findById(item._id).populate(
      'seller',
      'name email phone avatar campus'
    );

    res.status(201).json({
      success: true,
      message: 'Listing created successfully!',
      item: populated,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Update a marketplace listing
// @route   PUT /api/marketplace/:id
// @access  Private
export const updateMarketplaceItem = async (req, res, next) => {
  try {
    const existing = await MarketplaceItem.findById(req.params.id);

    if (!existing) {
      return res.status(404).json({
        success: false,
        message: 'Item not found.',
      });
    }

    if (existing.seller.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to update this listing.',
      });
    }

    const updates = pickFields(req.body, EDITABLE_MARKETPLACE_FIELDS);

    if (updates.price !== undefined) {
      const numericPrice = Number(updates.price);
      if (Number.isNaN(numericPrice) || numericPrice < 0) {
        return res.status(400).json({
          success: false,
          message: 'Price must be a valid non-negative number.',
        });
      }
      updates.price = numericPrice;
    }

    if (updates.deposit !== undefined) {
      const numericDeposit = Number(updates.deposit);
      if (Number.isNaN(numericDeposit) || numericDeposit < 0) {
        return res.status(400).json({
          success: false,
          message: 'Deposit must be a valid non-negative number.',
        });
      }
      updates.deposit = numericDeposit;
    }

    const effectiveType = updates.listingType || existing.listingType;
    if (effectiveType === 'buy') {
      updates.rentalPeriod = 'flat purchase';
      updates.deposit = 0;
    } else if (updates.listingType === 'rent' && (!updates.rentalPeriod || updates.rentalPeriod === 'flat purchase')) {
      updates.rentalPeriod = existing.rentalPeriod === 'flat purchase' ? 'per semester' : existing.rentalPeriod;
    }

    const item = await MarketplaceItem.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    }).populate('seller', 'name email phone avatar campus');

    res.status(200).json({
      success: true,
      message: 'Listing updated successfully.',
      item,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Delete a marketplace listing
// @route   DELETE /api/marketplace/:id
// @access  Private
export const deleteMarketplaceItem = async (req, res, next) => {
  try {
    const item = await MarketplaceItem.findById(req.params.id);

    if (!item) {
      return res.status(404).json({
        success: false,
        message: 'Item not found.',
      });
    }

    if (item.seller.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to delete this listing.',
      });
    }

    await item.deleteOne();

    res.status(200).json({
      success: true,
      message: 'Listing deleted successfully.',
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Get user's own marketplace listings
// @route   GET /api/marketplace/my/listings
// @access  Private
export const getMyMarketplaceItems = async (req, res, next) => {
  try {
    const items = await MarketplaceItem.find({ seller: req.user._id }).sort({
      createdAt: -1,
    });

    res.status(200).json({
      success: true,
      count: items.length,
      items,
    });
  } catch (err) {
    next(err);
  }
};
