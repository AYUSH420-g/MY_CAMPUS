import LostFoundItem from '../models/LostFoundItem.js';
import { findMatchesForItem, extractKeywords } from '../services/matcherService.js';
import { escapeRegex, parsePagination, pickFields, sanitizeDocumentContact } from '../utils/sanitize.js';

const EDITABLE_REPORT_FIELDS = [
  'title',
  'description',
  'category',
  'location',
  'dateOccurred',
  'identifyingMarks',
  'tags',
  'images',
  'contactInfo',
];

// @desc    Get all lost and found items with filters & search
// @route   GET /api/lost-found
// @access  Public (contact PII redacted unless authenticated)
export const getLostFoundItems = async (req, res, next) => {
  try {
    const {
      type,
      category,
      status = 'active',
      search,
      page = 1,
      limit = 20,
    } = req.query;

    const query = {};

    if (type && type !== 'all') {
      query.type = type;
    }

    if (category && category !== 'All') {
      query.category = category;
    }

    if (status === 'active') {
      query.status = { $in: ['open', 'matched'] };
    } else if (status && status !== 'all') {
      query.status = status;
    }

    if (search && String(search).trim()) {
      const safeRegex = new RegExp(escapeRegex(String(search).trim()), 'i');
      query.$or = [
        { title: safeRegex },
        { description: safeRegex },
        { location: safeRegex },
        { tags: { $in: [safeRegex] } },
      ];
    }

    const { page: currentPage, limit: parsedLimit, skip } = parsePagination(page, limit);

    const [rawItems, total] = await Promise.all([
      LostFoundItem.find(query)
        .populate('reporter', 'name email phone avatar campus')
        .populate('matchedWith', 'title type location dateOccurred')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parsedLimit),
      LostFoundItem.countDocuments(query),
    ]);

    const isAuth = Boolean(req.user);
    const items = rawItems.map((doc) => sanitizeDocumentContact(doc, 'reporter', isAuth));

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

// @desc    Get single lost/found item by ID
// @route   GET /api/lost-found/:id
// @access  Public (contact PII redacted unless authenticated)
export const getLostFoundItemById = async (req, res, next) => {
  try {
    const rawItem = await LostFoundItem.findById(req.params.id)
      .populate('reporter', 'name email phone avatar campus')
      .populate('matchedWith', 'title type category location dateOccurred images reporter');

    if (!rawItem) {
      return res.status(404).json({
        success: false,
        message: 'Lost & Found item not found.',
      });
    }

    const item = sanitizeDocumentContact(rawItem, 'reporter', Boolean(req.user));

    res.status(200).json({
      success: true,
      item,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Report a new lost or found item
// @route   POST /api/lost-found
// @access  Private
export const createLostFoundItem = async (req, res, next) => {
  try {
    const {
      type,
      title,
      description,
      category,
      location,
      dateOccurred,
      identifyingMarks,
      tags,
      images,
      contactInfo,
    } = req.body;

    if (!type || !title?.trim() || !description?.trim() || !category || !location?.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Please provide type (lost/found), title, description, category, and location.',
      });
    }

    let processedTags = Array.isArray(tags) ? tags.map((t) => String(t).trim().toLowerCase()).filter(Boolean) : [];
    if (processedTags.length === 0) {
      const extracted = extractKeywords(`${title} ${description}`);
      processedTags = Array.from(extracted).slice(0, 6);
    }

    const item = await LostFoundItem.create({
      type,
      title: title.trim(),
      description: description.trim(),
      category,
      location: location.trim(),
      campus: req.user.campus || 'Dhirubhai Ambani University',
      dateOccurred: dateOccurred || Date.now(),
      identifyingMarks: identifyingMarks?.trim() || '',
      tags: processedTags,
      images:
        Array.isArray(images) && images.filter(Boolean).length > 0
          ? images.filter(Boolean).slice(0, 5)
          : [
              type === 'lost'
                ? 'https://images.unsplash.com/photo-1584438784894-089d6a62b8fa?auto=format&fit=crop&w=600&q=80'
                : 'https://images.unsplash.com/photo-1549465220-1a8b9238cd48?auto=format&fit=crop&w=600&q=80',
            ],
      contactInfo: {
        name: contactInfo?.name || req.user.name,
        email: contactInfo?.email || req.user.email,
        phone: contactInfo?.phone || req.user.phone || '',
        notes: contactInfo?.notes || '',
      },
      reporter: req.user._id,
    });

    // Run auto-matcher immediately to check for counterpart matches
    const initialMatches = await findMatchesForItem(item._id, 30, 3, { isAuthenticated: true });

    // Transition to 'matched' status when a high-confidence match (>=70%) exists
    if (initialMatches.matches.some((m) => m.score >= 70)) {
      item.status = 'matched';
      await item.save();
    }

    const populated = await LostFoundItem.findById(item._id).populate(
      'reporter',
      'name email phone avatar campus'
    );

    res.status(201).json({
      success: true,
      message: `${type === 'lost' ? 'Lost item reported' : 'Found item logged'} successfully!`,
      item: populated,
      potentialMatchesCount: initialMatches.totalMatchesFound,
      topMatches: initialMatches.matches,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Update a lost/found report
// @route   PUT /api/lost-found/:id
// @access  Private
export const updateLostFoundItem = async (req, res, next) => {
  try {
    const existing = await LostFoundItem.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({
        success: false,
        message: 'Lost & Found item not found.',
      });
    }

    if (existing.reporter.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to update this report.',
      });
    }

    if (existing.status === 'resolved') {
      return res.status(400).json({
        success: false,
        message: 'Resolved reports cannot be edited.',
      });
    }

    const updates = pickFields(req.body, EDITABLE_REPORT_FIELDS);

    const updated = await LostFoundItem.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    }).populate('reporter', 'name email phone avatar campus');

    res.status(200).json({
      success: true,
      message: 'Report updated successfully.',
      item: updated,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Delete a lost/found report
// @route   DELETE /api/lost-found/:id
// @access  Private
export const deleteLostFoundItem = async (req, res, next) => {
  try {
    const item = await LostFoundItem.findById(req.params.id);
    if (!item) {
      return res.status(404).json({
        success: false,
        message: 'Lost & Found item not found.',
      });
    }

    if (item.reporter.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to delete this report.',
      });
    }

    // Clear reciprocal link if any counterpart points to this item
    await LostFoundItem.updateMany(
      { matchedWith: item._id },
      { $set: { matchedWith: null } }
    );

    await item.deleteOne();

    res.status(200).json({
      success: true,
      message: 'Report deleted successfully.',
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Get smart auto-matches for a specific lost/found item
// @route   GET /api/lost-found/:id/matches
// @access  Public (contact PII redacted unless authenticated)
export const getMatchesForItem = async (req, res, next) => {
  try {
    const minScore = req.query.minScore !== undefined ? Number(req.query.minScore) : 25;
    const limit = req.query.limit !== undefined ? Number(req.query.limit) : 10;

    const results = await findMatchesForItem(
      req.params.id,
      Number.isNaN(minScore) ? 25 : minScore,
      Number.isNaN(limit) ? 10 : Math.min(25, Math.max(1, limit)),
      { isAuthenticated: Boolean(req.user) }
    );

    res.status(200).json({
      success: true,
      targetItem: results.targetItem,
      totalMatches: results.totalMatchesFound,
      matches: results.matches,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Claim or confirm match between lost and found items
// @route   PUT /api/lost-found/:id/resolve
// @access  Private
export const resolveMatch = async (req, res, next) => {
  try {
    const { matchedWithId, notes } = req.body;
    const item = await LostFoundItem.findById(req.params.id);

    if (!item) {
      return res.status(404).json({
        success: false,
        message: 'Item not found.',
      });
    }

    if (item.reporter.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Only the reporter can mark this item as resolved.',
      });
    }

    if (item.status === 'resolved') {
      return res.status(400).json({
        success: false,
        message: 'This report is already resolved.',
      });
    }

    const now = new Date();
    const cleanNotes = typeof notes === 'string' ? notes.trim().slice(0, 500) : '';

    if (matchedWithId) {
      if (String(matchedWithId) === item._id.toString()) {
        return res.status(400).json({
          success: false,
          message: 'A report cannot be matched with itself.',
        });
      }

      const counterpart = await LostFoundItem.findById(matchedWithId);
      if (!counterpart) {
        return res.status(404).json({
          success: false,
          message: 'Counterpart report not found.',
        });
      }

      if (counterpart.type === item.type) {
        return res.status(400).json({
          success: false,
          message: `Cannot match a ${item.type} report with another ${counterpart.type} report.`,
        });
      }

      if (counterpart.status === 'resolved') {
        return res.status(400).json({
          success: false,
          message: 'The selected counterpart report has already been resolved.',
        });
      }

      item.matchedWith = counterpart._id;
      counterpart.status = 'resolved';
      counterpart.matchedWith = item._id;
      counterpart.resolvedAt = now;
      if (cleanNotes) counterpart.resolutionNotes = cleanNotes;
      await counterpart.save();
    }

    item.status = 'resolved';
    item.resolvedAt = now;
    if (cleanNotes) item.resolutionNotes = cleanNotes;
    await item.save();

    res.status(200).json({
      success: true,
      message: 'Item marked as resolved successfully!',
      item,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Get current user's lost & found reports
// @route   GET /api/lost-found/my/reports
// @access  Private
export const getMyReports = async (req, res, next) => {
  try {
    const reports = await LostFoundItem.find({ reporter: req.user._id })
      .populate('matchedWith', 'title type location dateOccurred')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: reports.length,
      reports,
    });
  } catch (err) {
    next(err);
  }
};
