const express = require('express');
const router = express.Router();
const {
    getDocumentTypes,
    submitDocument,
    getMyDocuments
} = require('../controllers/studentDocumentController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const upload = require('../middleware/uploadMiddleware');

// Student document/submission verification workflow
router.use(protect);

router.get('/types', authorize('student'), getDocumentTypes);
router.post('/', authorize('student'), upload.single('file'), submitDocument);
router.get('/mine', authorize('student'), getMyDocuments);

module.exports = router;