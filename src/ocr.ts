import { createWorker, OEM } from 'tesseract.js'
import script from 'tesseract.js/dist/worker.min.js?raw'
import core from 'tesseract.js-core/tesseract-core-lstm.wasm.js?raw'
import language from '@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz?inline'
export async function scan(file: File) {
  const workerPath = URL.createObjectURL(
    new Blob([core, '\n', script], { type: 'application/javascript' }),
  )
  try {
    // Tesseract appends a filename. A fragment keeps the request on the bundled data URL.
    const worker = await createWorker('eng', OEM.LSTM_ONLY, {
      langPath: language + '#',
      workerPath,
      workerBlobURL: false,
      cacheMethod: 'none',
      errorHandler: () => {},
    })
    try {
      return (await worker.recognize(file)).data.text.trim()
    } finally {
      await worker.terminate()
    }
  } finally {
    URL.revokeObjectURL(workerPath)
  }
}
