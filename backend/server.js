const express = require('express');
const cors = require('cors');
const multer = require('multer');

const app = express();
const upload = multer({ storage: multer.memoryStorage() });
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json({ limit: '50mb' }));

function decodeBase64ToUtf8(base64Value) {
  return Buffer.from(base64Value, 'base64').toString('utf8');
}

function encodeUtf8ToBase64(text) {
  return Buffer.from(text, 'utf8').toString('base64');
}

function looksLikePdfBase64(value) {
  return typeof value === 'string' && value.startsWith('JVBERi0');
}

function findPdfField(obj, path = []) {
  if (!obj || typeof obj !== 'object') return null;

  for (const [key, value] of Object.entries(obj)) {
    const nextPath = [...path, key];

    if (typeof value === 'string' && looksLikePdfBase64(value)) {
      return { path: nextPath, value };
    }

    if (value && typeof value === 'object') {
      const nested = findPdfField(value, nextPath);
      if (nested) return nested;
    }
  }

  return null;
}

function setValueByPath(obj, path, newValue) {
  const clone = JSON.parse(JSON.stringify(obj));
  let current = clone;

  for (let i = 0; i < path.length - 1; i += 1) {
    current = current[path[i]];
  }

  current[path[path.length - 1]] = newValue;
  return clone;
}

app.get('/api/health', (req, res) => {
  res.json({ ok: true });
});

app.post(
  '/api/inspect-json',
  upload.single('jsonFile'),
  (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: 'Missing jsonFile' });
      }

      const rawJsonText = req.file.buffer.toString('utf8');
      const parsedOuter = JSON.parse(rawJsonText);

      let outerJson;
      if (typeof parsedOuter === 'string') {
        outerJson = { content: parsedOuter };
      } else if (parsedOuter && typeof parsedOuter.content === 'string') {
        outerJson = parsedOuter;
      } else {
        return res.status(400).json({
          error: 'JSON must contain a content field with base64 string, or be a raw base64 JSON string.'
        });
      }

      const innerJsonText = decodeBase64ToUtf8(outerJson.content);
      const innerJson = JSON.parse(innerJsonText);
      const foundPdfField = findPdfField(innerJson);

      if (!foundPdfField) {
        return res.status(400).json({
          error: 'No PDF base64 field was found inside the decoded JSON.'
        });
      }

      return res.json({
        sourceName: req.file.originalname,
        pdfFieldPath: foundPdfField.path,
        currentPdfSizeBytes: Buffer.from(foundPdfField.value, 'base64').length,
        innerJsonPreview: innerJson
      });
    } catch (error) {
      return res.status(500).json({
        error: 'Failed to inspect JSON.',
        details: error.message
      });
    }
  }
);

app.post(
  '/api/rewrite-json',
  upload.fields([
    { name: 'jsonFile', maxCount: 1 },
    { name: 'pdfFile', maxCount: 1 }
  ]),
  (req, res) => {
    try {
      const jsonFile = req.files && req.files.jsonFile ? req.files.jsonFile[0] : null;
      const pdfFile = req.files && req.files.pdfFile ? req.files.pdfFile[0] : null;

      if (!jsonFile) {
        return res.status(400).json({ error: 'Missing jsonFile' });
      }

      if (!pdfFile) {
        return res.status(400).json({ error: 'Missing pdfFile' });
      }

      const rawJsonText = jsonFile.buffer.toString('utf8');
      const parsedOuter = JSON.parse(rawJsonText);

      let outerJson;
      if (typeof parsedOuter === 'string') {
        outerJson = { content: parsedOuter };
      } else if (parsedOuter && typeof parsedOuter.content === 'string') {
        outerJson = parsedOuter;
      } else {
        return res.status(400).json({
          error: 'JSON must contain a content field with base64 string, or be a raw base64 JSON string.'
        });
      }

      const innerJsonText = decodeBase64ToUtf8(outerJson.content);
      const innerJson = JSON.parse(innerJsonText);
      const foundPdfField = findPdfField(innerJson);

      if (!foundPdfField) {
        return res.status(400).json({
          error: 'No PDF base64 field was found inside the decoded JSON.'
        });
      }

      const newPdfBase64 = pdfFile.buffer.toString('base64');
      const updatedInnerJson = setValueByPath(innerJson, foundPdfField.path, newPdfBase64);
      const updatedOuterJson = {
        ...outerJson,
        content: encodeUtf8ToBase64(JSON.stringify(updatedInnerJson, null, 2))
      };

      const outputFileName = `rewritten-${jsonFile.originalname}`;

      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${outputFileName}"`);
      return res.status(200).send(JSON.stringify(updatedOuterJson, null, 2));
    } catch (error) {
      return res.status(500).json({
        error: 'Failed to rewrite JSON with the new PDF.',
        details: error.message
      });
    }
  }
);

app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});
