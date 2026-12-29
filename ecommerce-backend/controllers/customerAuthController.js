const bcrypt = require('bcrypt');
const crypto = require('crypto');

const Customer = require('../models/Customer');
const { uploadFile, deleteFile } = require('../services/fileUploadService');
const { enqueueEmail } = require('../services/emailQueueService');
const { buildCustomerVerificationEmailTemplate } = require('../services/emailTemplateService');
const {
  normalizeEmail,
  buildSafeCustomer,
  createCustomerAuthToken,
  createCustomerEmailVerificationToken,
  verifyCustomerEmailVerificationToken,
  createOAuthStateToken,
  verifyOAuthStateToken,
} = require('../utils/customerAuth');

const GOOGLE_AUTH_SCOPES = ['openid', 'email', 'profile'];

function getGoogleConfig() {
  const config = {
    clientId: String(process.env.GOOGLE_CLIENT_ID || process.env.CLIENT_ID || '').trim(),
    clientSecret: String(process.env.GOOGLE_CLIENT_SECRET || process.env.CLIENT_SECRET || '').trim(),
    callbackUrl: String(process.env.GOOGLE_CALLBACK_URL || '').trim(),
  };
  const missing = [
    ['GOOGLE_CLIENT_ID (or CLIENT_ID)', config.clientId],
    ['GOOGLE_CLIENT_SECRET (or CLIENT_SECRET)', config.clientSecret],
    ['GOOGLE_CALLBACK_URL', config.callbackUrl],
  ].filter(([, value]) => !value).map(([name]) => name);

  if (missing.length) {
    throw new Error(`Google OAuth is not configured. Set ${missing.join(', ')} in the backend environment.`);
  }

  let callback;
  try {
    callback = new URL(config.callbackUrl);
  } catch {
    throw new Error('GOOGLE_CALLBACK_URL must be an absolute URL registered in Google Cloud Console.');
  }
  if (!['http:', 'https:'].includes(callback.protocol)) {
    throw new Error('GOOGLE_CALLBACK_URL must use HTTP or HTTPS.');
  }

  return config;
}

function getCustomerAuthFrontendOrigin() {
  const configuredUrl = String(process.env.CUSTOMER_AUTH_FRONTEND_URL || '').trim();
  if (!configuredUrl) {
    throw new Error('Set CUSTOMER_AUTH_FRONTEND_URL in the backend environment to your storefront origin.');
  }

  let frontendUrl;
  try {
    frontendUrl = new URL(configuredUrl);
  } catch {
    throw new Error('CUSTOMER_AUTH_FRONTEND_URL must be an absolute storefront origin, such as http://localhost:3000.');
  }
  if (!['http:', 'https:'].includes(frontendUrl.protocol)) {
    throw new Error('CUSTOMER_AUTH_FRONTEND_URL must use HTTP or HTTPS');
  }
  if (frontendUrl.origin !== configuredUrl.replace(/\/+$/, '')) {
    throw new Error('CUSTOMER_AUTH_FRONTEND_URL must be an origin only, without a path.');
  }

  return frontendUrl.origin;
}

function sendGooglePopupResult(res, payload, statusCode = 200) {
  let frontendOrigin;
  try {
    frontendOrigin = getCustomerAuthFrontendOrigin();
  } catch (error) {
    if (payload.type !== 'CUSTOMER_AUTH_ERROR') {
      console.error('Google customer popup configuration error:', error);
      return res.status(statusCode).json({ message: error.message });
    }
    frontendOrigin = '*';
  }

  if (res.locals.googleAuthChannel && frontendOrigin !== '*') {
    const callback = new URL('/store/auth/google/callback', frontendOrigin);
    callback.hash = new URLSearchParams({
      channel: res.locals.googleAuthChannel,
      result: JSON.stringify(payload),
    }).toString();
    res.set('Cache-Control', 'no-store');
    res.set('Referrer-Policy', 'no-referrer');
    return res.redirect(303, callback.toString());
  }

  const message = JSON.stringify(payload)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026');
  res.set('Cache-Control', 'no-store');
  res.set('X-Content-Type-Options', 'nosniff');
  return res.status(statusCode).type('html').send(
    `<!doctype html><html><head><meta charset="utf-8"><title>Google sign-in</title></head>` +
    `<body><p>Sign-in complete. You may close this window.</p><script>` +
    `if (window.opener) window.opener.postMessage(${message}, ${JSON.stringify(frontendOrigin)});` +
    `window.close();</script></body></html>`,
  );
}

function buildGoogleAuthUrl(state) {
  const { clientId, callbackUrl } = getGoogleConfig();
  getCustomerAuthFrontendOrigin();
  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  url.searchParams.set('client_id', clientId);
  url.searchParams.set('redirect_uri', callbackUrl);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('scope', GOOGLE_AUTH_SCOPES.join(' '));
  url.searchParams.set('state', state);
  url.searchParams.set('access_type', 'offline');
  url.searchParams.set('include_granted_scopes', 'true');
  url.searchParams.set('prompt', 'consent');
  return url.toString();
}

async function exchangeGoogleCodeForTokens(code) {
  const { clientId, clientSecret, callbackUrl } = getGoogleConfig();

  const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: callbackUrl,
      grant_type: 'authorization_code',
    }),
  });

  const tokenPayload = await tokenResponse.json();
  if (!tokenResponse.ok) {
    throw new Error(tokenPayload.error_description || tokenPayload.error || 'Failed to exchange Google auth code');
  }

  if (!tokenPayload.id_token) {
    throw new Error('Google response is missing id_token');
  }

  return tokenPayload;
}

async function verifyGoogleIdentity(idToken) {
  const verificationResponse = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`);
  const identity = await verificationResponse.json();

  if (!verificationResponse.ok || identity.error_description) {
    throw new Error(identity.error_description || 'Invalid Google id_token');
  }

  const { clientId } = getGoogleConfig();
  if (identity.aud !== clientId) {
    throw new Error('Google token audience mismatch');
  }

  if (!identity.sub) {
    throw new Error('Google token is missing subject');
  }

  const email = normalizeEmail(identity.email);
  const emailVerified = identity.email_verified === 'true' || identity.email_verified === true;

  return {
    providerId: String(identity.sub),
    email,
    emailVerified,
    firstName: identity.given_name || '',
    lastName: identity.family_name || '',
    profileImage: identity.picture || null,
  };
}

async function findCustomerByGoogleProviderId(providerId) {
  return Customer.findOne({
    authProviders: {
      $elemMatch: {
        provider: 'GOOGLE',
        providerId,
      },
    },
  });
}

function ensureCustomerCanAuthenticate(customer) {
  if (!customer) {
    return {
      ok: false,
      statusCode: 401,
      message: 'Invalid credentials',
    };
  }

  if (customer.status !== 'ACTIVE') {
    return {
      ok: false,
      statusCode: 403,
      message: `Customer is ${String(customer.status).toLowerCase()}`,
    };
  }

  return { ok: true };
}

function buildCustomerEmailVerificationUrl(req, token) {
  const baseUrl = String(process.env.CUSTOMER_EMAIL_VERIFY_BASE_URL || '').trim();

  if (baseUrl) {
    const url = new URL(baseUrl);
    url.searchParams.set('token', token);
    return url.toString();
  }

  return `${req.protocol}://${req.get('host')}/api/customer/auth/verify-email?token=${encodeURIComponent(token)}`;
}

function getVerificationResendCooldownMs() {
  const cooldownSeconds = Number(process.env.CUSTOMER_VERIFICATION_RESEND_COOLDOWN_SECONDS || 60);
  const safeSeconds = Number.isFinite(cooldownSeconds) && cooldownSeconds > 0 ? cooldownSeconds : 60;
  return safeSeconds * 1000;
}

function getVerificationMetadata(customer) {
  const rootMetadata = customer.metadata && typeof customer.metadata === 'object' && !Array.isArray(customer.metadata)
    ? { ...customer.metadata }
    : {};

  const emailVerification = rootMetadata.emailVerification
    && typeof rootMetadata.emailVerification === 'object'
    && !Array.isArray(rootMetadata.emailVerification)
    ? { ...rootMetadata.emailVerification }
    : {};

  return {
    rootMetadata,
    emailVerification,
  };
}

function getResendRemainingMs(customer) {
  const { emailVerification } = getVerificationMetadata(customer);
  const lastSentAt = emailVerification.lastSentAt ? new Date(emailVerification.lastSentAt) : null;

  if (!lastSentAt || Number.isNaN(lastSentAt.getTime())) {
    return 0;
  }

  const cooldownMs = getVerificationResendCooldownMs();
  const elapsedMs = Date.now() - lastSentAt.getTime();
  return Math.max(0, cooldownMs - elapsedMs);
}

async function markVerificationEmailSent(customer) {
  const { rootMetadata, emailVerification } = getVerificationMetadata(customer);

  customer.metadata = {
    ...rootMetadata,
    emailVerification: {
      ...emailVerification,
      lastSentAt: new Date().toISOString(),
      resendCount: Number(emailVerification.resendCount || 0) + 1,
    },
  };

  await customer.save();
}

async function queueVerificationEmailForCustomer({ customer, req }) {
  const verifyToken = createCustomerEmailVerificationToken(customer);
  const verifyUrl = buildCustomerEmailVerificationUrl(req, verifyToken);
  const emailContent = buildCustomerVerificationEmailTemplate({
    firstName: customer.firstName,
    verifyUrl,
  });

  await enqueueEmail({
    to: customer.email,
    subject: emailContent.subject,
    html: emailContent.html,
    text: emailContent.text,
  });

  await markVerificationEmailSent(customer);
  return { verifyUrl };
}

async function registerCustomer(req, res) {
  let uploadedProfileImage;
  let customerCreated = false;

  try {
    const {
      firstName = '',
      lastName = '',
      email,
      phone = '',
      password,
    } = req.body || {};

    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }

    const normalizedEmail = normalizeEmail(email);
    if (!normalizedEmail) {
      return res.status(400).json({ message: 'Email is invalid' });
    }

    const existing = await Customer.findOne({ email: normalizedEmail });
    if (existing) {
      return res.status(409).json({ message: 'Customer email already exists' });
    }

    const passwordHash = await bcrypt.hash(String(password), 12);

    if (req.file) {
      uploadedProfileImage = await uploadFile(req.file, 'customers/profiles');
    }

    const customer = await Customer.create({
      firstName: String(firstName || '').trim(),
      lastName: String(lastName || '').trim(),
      email: normalizedEmail,
      phone: String(phone || '').trim(),
      passwordHash,
      profileImage: uploadedProfileImage?.url || null,
      profileImageKey: uploadedProfileImage?.key || null,
      status: 'ACTIVE',
      emailVerified: false,
      authProviders: [
        {
          provider: 'LOCAL',
          providerId: null,
          email: normalizedEmail,
        },
      ],
      lastLoginAt: new Date(),
    });
    customerCreated = true;

    try {
      await queueVerificationEmailForCustomer({ customer, req });
    } catch (emailError) {
      console.error('Queue customer verification email error:', emailError);
    }

    const token = createCustomerAuthToken(customer);

    return res.status(201).json({
      message: 'Customer registered successfully',
      token,
      customer: buildSafeCustomer(customer),
    });
  } catch (error) {
    if (!customerCreated && uploadedProfileImage?.key) {
      await deleteFile(uploadedProfileImage.key).catch((cleanupError) => {
        console.error('Customer register profile image cleanup error:', cleanupError);
      });
    }

    console.error('Register customer error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

async function resendCustomerVerificationEmail(req, res) {
  try {
    const normalizedEmail = normalizeEmail(req.body?.email);
    if (!normalizedEmail) {
      return res.status(400).json({ message: 'Email is required' });
    }

    const customer = await Customer.findOne({ email: normalizedEmail });

    if (!customer) {
      return res.status(200).json({
        message: 'If the email exists, a verification link has been queued',
      });
    }

    if (customer.emailVerified) {
      return res.status(200).json({
        message: 'Email is already verified',
      });
    }

    const remainingMs = getResendRemainingMs(customer);
    if (remainingMs > 0) {
      const retryAfterSeconds = Math.ceil(remainingMs / 1000);
      return res.status(429).json({
        message: 'Please wait before requesting another verification email',
        retryAfterSeconds,
      });
    }

    await queueVerificationEmailForCustomer({ customer, req });

    return res.status(200).json({
      message: 'Verification email queued successfully',
    });
  } catch (error) {
    console.error('Resend customer verification email error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

async function verifyCustomerEmail(req, res) {
  try {
    const token = String(req.query.token || '').trim();
    if (!token) {
      return res.status(400).json({ message: 'Verification token is required' });
    }

    let payload;
    try {
      payload = verifyCustomerEmailVerificationToken(token);
    } catch (_error) {
      return res.status(400).json({ message: 'Invalid or expired verification token' });
    }

    const customer = await Customer.findById(payload.customerId || payload.sub);
    if (!customer) {
      return res.status(404).json({ message: 'Customer not found' });
    }

    if (!customer.emailVerified) {
      customer.emailVerified = true;
      await customer.save();
    }

    const redirectUrl = String(process.env.CUSTOMER_EMAIL_VERIFIED_REDIRECT_URL || '').trim();
    if (redirectUrl) {
      const url = new URL(redirectUrl);
      url.searchParams.set('status', 'verified');
      url.searchParams.set('email', customer.email);
      return res.redirect(url.toString());
    }

    return res.status(200).json({
      message: 'Email verified successfully',
      customer: {
        id: customer._id,
        email: customer.email,
        emailVerified: customer.emailVerified,
      },
    });
  } catch (error) {
    console.error('Verify customer email error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

async function loginCustomer(req, res) {
  try {
    const { email, password } = req.body || {};

    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }

    const normalizedEmail = normalizeEmail(email);
    const customer = await Customer.findOne({ email: normalizedEmail }).select('+passwordHash');

    const customerState = ensureCustomerCanAuthenticate(customer);
    if (!customerState.ok) {
      return res.status(customerState.statusCode).json({ message: customerState.message });
    }

    if (!customer.passwordHash) {
      return res.status(400).json({ message: 'This account does not have local password login enabled' });
    }

    const isPasswordValid = await bcrypt.compare(String(password), customer.passwordHash);
    if (!isPasswordValid) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    customer.lastLoginAt = new Date();
    await customer.save();

    const token = createCustomerAuthToken(customer);

    return res.status(200).json({
      message: 'Customer login successful',
      token,
      customer: buildSafeCustomer(customer),
    });
  } catch (error) {
    console.error('Customer login error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

async function startGoogleAuth(req, res) {
  try {
    const channel = typeof req.query.channel === 'string' && /^[a-f0-9]{32}$/.test(req.query.channel)
      ? req.query.channel : null;
    if (channel) res.locals.googleAuthChannel = channel;
    const state = createOAuthStateToken(channel);
    const googleUrl = buildGoogleAuthUrl(state);
    const { callbackUrl } = getGoogleConfig();
    const callbackPath = new URL(callbackUrl).pathname;
    res.cookie('customer_google_oauth_state', state, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 10 * 60 * 1000,
      path: callbackPath,
    });
    return res.redirect(googleUrl);
  } catch (error) {
    console.error('Start Google customer auth error:', error);
    return sendGooglePopupResult(res, {
      type: 'CUSTOMER_AUTH_ERROR',
      error: error.message || 'Google authentication is unavailable',
    }, 500);
  }
}

async function handleGoogleCallback(req, res) {
  const { code, state } = req.query || {};
  const callbackPath = '/api/customer/auth/google/callback';
  const cookieHeader = req.get('cookie') || '';
  const stateCookie = cookieHeader
    .split(';')
    .map((entry) => entry.trim())
    .find((entry) => entry.startsWith('customer_google_oauth_state='))
    ?.slice('customer_google_oauth_state='.length);

  if (!state || !stateCookie) {
    return sendGooglePopupResult(res, {
      type: 'CUSTOMER_AUTH_ERROR',
      error: 'Google sign-in expired. Please try again.',
    }, 400);
  }

  const suppliedState = Buffer.from(String(state));
  const savedState = Buffer.from(stateCookie);
  res.clearCookie('customer_google_oauth_state', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: callbackPath,
  });
  if (suppliedState.length !== savedState.length || !crypto.timingSafeEqual(suppliedState, savedState)) {
    return sendGooglePopupResult(res, {
      type: 'CUSTOMER_AUTH_ERROR',
      error: 'Invalid OAuth state',
    }, 400);
  }

  try {
    const verifiedState = verifyOAuthStateToken(String(state));
    if (typeof verifiedState.channel === 'string' && /^[a-f0-9]{32}$/.test(verifiedState.channel)) {
      res.locals.googleAuthChannel = verifiedState.channel;
    }
  } catch (_error) {
    return sendGooglePopupResult(res, {
      type: 'CUSTOMER_AUTH_ERROR',
      error: 'Invalid OAuth state',
    }, 400);
  }

  if (!code) {
    return sendGooglePopupResult(res, {
      type: 'CUSTOMER_AUTH_ERROR',
      error: 'Google sign-in was cancelled. Please try again.',
    }, 400);
  }

  try {
    const tokens = await exchangeGoogleCodeForTokens(String(code));
    const googleIdentity = await verifyGoogleIdentity(tokens.id_token);

    let authenticatedCustomer = null;

    const customerByProvider = await findCustomerByGoogleProviderId(googleIdentity.providerId);

    if (customerByProvider) {
      authenticatedCustomer = customerByProvider;
    } else {

      if (!googleIdentity.email || !googleIdentity.emailVerified) {
        throw new Error('Google account email is missing or not verified');
      }

      const existingCustomerByEmail = await Customer.findOne({ email: googleIdentity.email });

      if (existingCustomerByEmail) {
        const state = ensureCustomerCanAuthenticate(existingCustomerByEmail);
        if (!state.ok) {
          return sendGooglePopupResult(res, { type: 'CUSTOMER_AUTH_ERROR', error: state.message }, state.statusCode);
        }
        const alreadyLinked = (existingCustomerByEmail.authProviders || []).some(
          (provider) => provider.provider === 'GOOGLE' && provider.providerId === googleIdentity.providerId
        );

        const linkedToAnotherProvider = (existingCustomerByEmail.authProviders || []).some(
          (provider) => provider.provider === 'GOOGLE' && provider.providerId && provider.providerId !== googleIdentity.providerId
        );

        if (linkedToAnotherProvider && !alreadyLinked) {
          throw new Error('This customer account is linked to a different Google identity');
        }

        if (!alreadyLinked) {
          existingCustomerByEmail.authProviders.push({
            provider: 'GOOGLE',
            providerId: googleIdentity.providerId,
            email: googleIdentity.email,
            profileImage: googleIdentity.profileImage,
          });
        }

        if (!existingCustomerByEmail.profileImage && googleIdentity.profileImage) {
          existingCustomerByEmail.profileImage = googleIdentity.profileImage;
        }

        if (!existingCustomerByEmail.firstName && googleIdentity.firstName) {
          existingCustomerByEmail.firstName = googleIdentity.firstName;
        }

        if (!existingCustomerByEmail.lastName && googleIdentity.lastName) {
          existingCustomerByEmail.lastName = googleIdentity.lastName;
        }

        existingCustomerByEmail.emailVerified = true;
        existingCustomerByEmail.lastLoginAt = new Date();
        await existingCustomerByEmail.save();

        authenticatedCustomer = existingCustomerByEmail;
      } else {
        authenticatedCustomer = await Customer.create({
          firstName: googleIdentity.firstName,
          lastName: googleIdentity.lastName,
          email: googleIdentity.email,
          phone: '',
          passwordHash: null,
          profileImage: googleIdentity.profileImage,
          status: 'ACTIVE',
          emailVerified: true,
          authProviders: [
            {
              provider: 'GOOGLE',
              providerId: googleIdentity.providerId,
              email: googleIdentity.email,
              profileImage: googleIdentity.profileImage,
            },
          ],
          lastLoginAt: new Date(),
        });
      }
    }

    const customerState = ensureCustomerCanAuthenticate(authenticatedCustomer);
    if (!customerState.ok) {
      return sendGooglePopupResult(res, {
        type: 'CUSTOMER_AUTH_ERROR',
        error: customerState.message,
      }, customerState.statusCode);
    }

    authenticatedCustomer.lastLoginAt = new Date();
    await authenticatedCustomer.save();

    const token = createCustomerAuthToken(authenticatedCustomer);

    return sendGooglePopupResult(res, {
      type: 'CUSTOMER_AUTH_SUCCESS',
      token,
      customer: buildSafeCustomer(authenticatedCustomer),
    });
  } catch (error) {
    console.error('Google customer callback error:', error);

    if (String(error.message || '').includes('linked to a different Google identity')) {
      return sendGooglePopupResult(res, {
        type: 'CUSTOMER_AUTH_ERROR',
        error: error.message,
      }, 409);
    }

    if (String(error.message || '').includes('not verified')) {
      return sendGooglePopupResult(res, {
        type: 'CUSTOMER_AUTH_ERROR',
        error: error.message,
      }, 403);
    }

    if (String(error.message || '').includes('Duplicate')) {
      return sendGooglePopupResult(res, {
        type: 'CUSTOMER_AUTH_ERROR',
        error: 'Google account is already linked to another customer',
      }, 409);
    }

    return sendGooglePopupResult(res, {
      type: 'CUSTOMER_AUTH_ERROR',
      error: error.message || 'Google authentication failed',
    }, 400);
  }
}

function logoutCustomer(_req, res) {
  return res.status(200).json({ message: 'Customer logout successful' });
}

function getMe(req, res) {
  return res.status(200).json({
    customer: buildSafeCustomer(req.customer),
  });
}

module.exports = {
  registerCustomer,
  loginCustomer,
  startGoogleAuth,
  handleGoogleCallback,
  verifyCustomerEmail,
  resendCustomerVerificationEmail,
  logoutCustomer,
  getMe,
};
