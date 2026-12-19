import assert from 'node:assert/strict'
import test from 'node:test'
import { preset, synthesize, streamPcm, discover, modelFeatures } from '../protocols.mjs'
import { normalizeConfig } from '../store.mjs'
import { createProvider } from '../index.mjs'

const pcm = Buffer.from([1, 0, 2, 0, 3, 0, 4, 0])
const mp3 = Buffer.from([0x49, 0x44, 0x33, 0x03, 0x00, 0x00, 0x00, 0x00])
const profile = () => ({ ...preset('dafeiyu'), id: 'dfy', apiKey: 'dfy_sk_test_key' })

test('DaFeiYu preset exposes 4 official voices, 12 Drama 3 audio tags, and snapshot capabilities', () => {
  const p = profile()
  assert.equal(p.baseURL, 'https://tts.licoai.tech/tts-api/v1')
  assert.deepEqual(p.voices.map(v => v.id), ['deepseek', 'claude', 'gemini2', 'gpt2'])
  assert.equal(p.selection.model, 'drama-3-tts')
  assert.equal(p.selection.voice, 'deepseek')

  const features = modelFeatures('dafeiyu', p.models[0], p)
  assert.equal(features.streaming, true)
  assert.equal(features.speechInstruction, false)
  assert.equal(features.audioTags.length, 12)
  assert.ok(features.audioTags.some(tag => tag.value === '[轻笑]'))
  assert.ok(features.audioTags.some(tag => tag.value === '[亲亲]'))

  const state = normalizeConfig({ profiles: [p], activeId: p.id, takeoverEnabled: true })
  const snapshot = createProvider({ state, active: () => state.profiles[0] }).getSnapshot()
  assert.equal(snapshot.ready, true)
  assert.deepEqual(snapshot.formats, ['wav', 'mp3'])
  assert.equal(snapshot.maxTextLength, 4096)
  assert.equal(snapshot.models[0].audioTags.length, 12)
})

test('DaFeiYu synthesizes WAV (24 kHz PCM), MP3, and streams 24 kHz PCM', async () => {
  const p = profile(), signal = new AbortController().signal
  const calls = []
  const transport = async (url, init) => {
    assert.equal(init.method, 'POST')
    assert.equal(init.signal, signal)
    assert.equal(init.redirect, 'error')
    const body = JSON.parse(init.body)
    calls.push({ url, auth: init.headers.authorization, body })
    if (body.response_format === 'mp3') return new Response(mp3, { headers: { 'content-type': 'audio/mpeg' } })
    return new Response(pcm, { headers: { 'content-type': 'audio/pcm' } })
  }

  const wav = await synthesize(p, { text: '[轻笑] 你好呀', voice: 'gemini2', format: 'wav', signal }, transport)
  assert.equal(wav.format, 'wav')
  assert.equal(wav.data.readUInt32LE(24), 24000)
  assert.equal(wav.data.readUInt16LE(22), 1)
  assert.equal(wav.data.readUInt16LE(34), 16)
  assert.deepEqual(wav.data.subarray(44), pcm)
  assert.equal(calls[0].url, 'https://tts.licoai.tech/tts-api/v1/audio/speech')
  assert.equal(calls[0].auth, 'Bearer dfy_sk_test_key')
  assert.deepEqual(calls[0].body, {
    model: 'drama-3-tts', voice: 'gemini2', input: '[轻笑] 你好呀', response_format: 'pcm', sample_rate: 24000,
  })

  const mp3Result = await synthesize(p, { text: '你好', voice: 'gpt2', format: 'mp3', signal }, transport)
  assert.equal(mp3Result.format, 'mp3')
  assert.deepEqual(mp3Result.data, mp3)
  assert.equal(calls[1].body.sample_rate, undefined)

  const chunks = []
  for await (const chunk of streamPcm(p, { text: '流式测试', voice: 'claude', signal }, transport)) chunks.push(chunk)
  assert.deepEqual(Buffer.concat(chunks), pcm)
  assert.equal(calls[2].body.sample_rate, 24000)
})

test('DaFeiYu rejects unsupported speechInstruction and propagates stream abort', async () => {
  const p = profile()
  await assert.rejects(
    synthesize(p, { text: 'hi', speechInstruction: 'happy', format: 'wav', signal: AbortSignal.timeout(1000) }, () => { throw new Error('unexpected') }),
    { code: 'external-option-unsupported' },
  )

  const controller = new AbortController()
  let cancelled = false
  const transport = async () => new Response(new ReadableStream({ start(c) { c.enqueue(pcm) }, cancel() { cancelled = true } }))
  await assert.rejects(async () => {
    for await (const chunk of streamPcm(p, { text: 'cancel me', signal: controller.signal }, transport)) {
      assert.deepEqual(Buffer.from(chunk), pcm)
      controller.abort()
    }
  }, { name: 'AbortError' })
  assert.equal(cancelled, true)
})

test('DaFeiYu discovery pulls models, 4 official voices, and personal cloned voices while filtering legacy extras', async () => {
  const p = profile()
  const transport = async (url, init) => {
    assert.equal(init.method, 'GET')
    assert.equal(init.headers.authorization, 'Bearer dfy_sk_test_key')
    if (url.endsWith('/models')) {
      return Response.json({
        data: [
          { id: 'drama-3-tts', name: 'Drama 3' },
          { id: 'tts-1' },
          { id: 'unrelated-chat-model' },
        ],
      })
    }
    if (url.endsWith('/voices')) {
      return Response.json({
        voices: [
          { id: 'deepseek', name: '大肥鱼（官方推荐）' },
          { id: 'claude', name: '小克（官方推荐）' },
          { id: 'gemini2', name: '吉奇猫 2（官方推荐）' },
          { id: 'gpt2', name: '龙娘 2（官方推荐）' },
          { id: 'gemini', name: '吉奇猫 1（兼容）' },
          { id: 'gpt', name: '龙娘 1（兼容）' },
          { id: 'fish-ad-xuejie', name: 'AD学姐' },
          { id: 'dfyclone-u1-myfish', name: '我的克隆小鱼' },
        ],
      })
    }
    throw new Error(`unexpected url: ${url}`)
  }

  const result = await discover(p, transport, AbortSignal.timeout(1000))
  assert.equal(result.connected, true)
  assert.deepEqual(result.errors, [])
  assert.deepEqual(result.models.map(m => m.id), ['drama-3-tts', 'tts-1'])
  assert.deepEqual(result.voices.map(v => v.id), ['deepseek', 'claude', 'gemini2', 'gpt2', 'dfyclone-u1-myfish'])

  const rejected = await discover(p, async () => new Response('', { status: 401 }), AbortSignal.timeout(1000))
  assert.equal(rejected.connected, false)
  assert.ok(rejected.errors.every(err => err.code === 'api-key-rejected'))

  const quota = await discover(p, async () => new Response('', { status: 402 }), AbortSignal.timeout(1000))
  assert.equal(quota.connected, false)
  assert.ok(quota.errors.every(err => err.code === 'external-quota-exceeded'))
})

test('DaFeiYu enforces text and format limits before sending complete or streaming requests', async () => {
  const p = { ...profile(), maxTextLength: 10000 }
  const signal = AbortSignal.timeout(5000)
  const text = '你'.repeat(4096)
  const calls = []
  const transport = async (_url, init) => {
    calls.push(JSON.parse(init.body))
    return new Response(pcm)
  }
  const provider = createProvider({ active: () => p, state: { profiles: [p] } }, transport)
  assert.equal(provider.getSnapshot().maxTextLength, 4096)
  const state = normalizeConfig({ profiles: [p], activeId: p.id, takeoverEnabled: true })
  assert.equal(state.profiles[0].maxTextLength, 4096)
  await provider.synthesize({ text, format: 'wav', signal })
  await assert.rejects(provider.synthesize({ text: text + '好', format: 'mp3', signal }), { code: 'text-too-long' })
  await assert.rejects(provider.streamPcm({ text: text + '好', signal }).next(), { code: 'text-too-long' })
  await assert.rejects(provider.synthesize({ text: 'hi', format: 'ogg', signal }), { code: 'audio-format-unsupported' })
  p.maxTextLength = 100
  assert.equal(provider.getSnapshot().maxTextLength, 100)
  await assert.rejects(provider.streamPcm({ text: 'a'.repeat(101), signal }).next(), { code: 'text-too-long' })
  assert.deepEqual(calls.map(body => body.input), [text])
})

test('DaFeiYu rejects a WAV returned for MP3 and malformed PCM without playing it', async () => {
  const p = profile()
  const signal = AbortSignal.timeout(5000)
  const wav = async () => new Response(Buffer.from('RIFF1234WAVE'), { headers: { 'content-type': 'audio/wav' } })
  await assert.rejects(synthesize(p, { text: 'hi', format: 'mp3', signal }, wav), { code: 'invalid-audio-format' })
  await assert.rejects(streamPcm(p, { text: 'hi', signal }, wav).next(), { code: 'invalid-audio-format' })
  await assert.rejects(synthesize(p, { text: 'hi', format: 'wav', signal }, async () => new Response(pcm.subarray(0, 3))), { code: 'invalid-audio-format' })
})

test('DaFeiYu cancels oversized complete and streaming responses at the 32 MiB limit', async () => {
  const p = profile()
  const request = { text: 'hi', signal: AbortSignal.timeout(5000) }
  const block = Buffer.alloc(1024 * 1024)
  let cancelled = 0
  const transport = async () => {
    let remaining = 34
    return new Response(new ReadableStream({
      pull(controller) {
        if (remaining-- > 0) controller.enqueue(block)
        else controller.close()
      },
      cancel() { cancelled++ },
    }))
  }
  await assert.rejects(synthesize(p, { ...request, format: 'wav' }, transport), { code: 'audio-too-large' })
  let received = 0
  await assert.rejects(async () => {
    for await (const chunk of streamPcm(p, request, transport)) received += chunk.length
  }, { code: 'audio-too-large' })
  assert.equal(received, 32 * 1024 * 1024)
  assert.equal(cancelled, 2)
})

test('DaFeiYu preserves cancellation when one discovery request has already succeeded', async () => {
  const controller = new AbortController()
  const { signal } = controller
  const pending = discover(profile(), async (url, init) => {
    assert.equal(init.signal, signal)
    if (url.endsWith('/models')) return Response.json({ data: [{ id: 'drama-3' }] })
    await new Promise(resolve => setImmediate(resolve))
    controller.abort()
    signal.throwIfAborted()
  }, signal)
  await assert.rejects(pending, { name: 'AbortError' })
})

test('DaFeiYu counts unique local and remote voice IDs and retains models on voice overflow', async () => {
  const p = profile()
  const voices = Array.from({ length: 1996 }, (_, index) => ({ id: 'dfyclone-' + index }))
  const transport = async url => url.endsWith('/models')
    ? Response.json({ data: [{ id: 'drama-3' }] })
    : Response.json({ voices: [p.voices[0], ...voices, voices[0]] })
  const full = await discover(p, transport)
  assert.deepEqual(full.errors, [])
  assert.equal(full.voices.length, 1997)
  voices.push({ id: 'dfyclone-extra' })
  const result = await discover(p, transport)
  assert.deepEqual(result.models, [{ id: 'drama-3', name: 'drama-3' }])
  assert.equal(result.voices, undefined)
  assert.deepEqual(result.errors, [{ kind: 'voices', code: 'external-catalog-limit' }])
})
