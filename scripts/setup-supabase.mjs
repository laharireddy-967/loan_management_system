// Use Node 18 built-in modules only.
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

// Read a simple key=value file without a third-party package.
async function readEnvFile(fileName) {
  const filePath = resolve(process.cwd(), fileName);
  let text;
  try {
    text = await readFile(filePath, 'utf8');
  } catch {
    throw new Error(`${fileName} is missing.`);
  }

  return text.split(/\r?\n/).reduce((values, line) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) return values;
    const equals = trimmed.indexOf('=');
    if (equals < 1) return values;
    const key = trimmed.slice(0, equals).trim();
    const value = trimmed.slice(equals + 1).trim().replace(/^['"]|['"]$/g, '');
    values[key] = value;
    return values;
  }, {});
}

// Send one request to the Supabase Management API.
async function apiRequest(method, path, token, body) {
  const response = await fetch(`https://api.supabase.com${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  const text = await response.text();
  if (!response.ok) {
    throw new Error(`Management API ${response.status}: ${text.slice(0, 250)}`);
  }

  return text ? JSON.parse(text) : {};
}

// Run one SQL query through the Management API.
async function runQuery(token, ref, query, readOnly = false) {
  return apiRequest(
    'POST',
    `/v1/projects/${ref}/database/query`,
    token,
    { query, read_only: readOnly }
  );
}

// Get rows from a query response in several supported shapes.
function queryRows(response) {
  if (Array.isArray(response)) return response;
  if (Array.isArray(response?.data)) return response.data;
  if (Array.isArray(response?.result)) return response.result;
  return [];
}

// Inspect existing public tables, columns, and policies.
async function inspectSchema(token, ref, verify = false) {
  const tableResponse = await runQuery(
    token,
    ref,
    `SELECT table_name FROM information_schema.tables
     WHERE table_schema = 'public'
     ORDER BY table_name`,
    true
  );
  const columnResponse = await runQuery(
    token,
    ref,
    `SELECT table_name, column_name, data_type
     FROM information_schema.columns
     WHERE table_schema = 'public'
     ORDER BY table_name, ordinal_position`,
    true
  );
  const policyResponse = await runQuery(
    token,
    ref,
    `SELECT policyname, tablename
     FROM pg_policies
     WHERE schemaname = 'public'
       AND tablename IN ('loans', 'payments')
     ORDER BY tablename, policyname`,
    true
  );

  const tables = queryRows(tableResponse).map((row) => row.table_name);
  const columns = queryRows(columnResponse);
  const policies = queryRows(policyResponse);

  console.log(`Tables found: ${tables.join(', ') || 'none'}`);
  console.log(
    `Columns found: ${columns
      .map((row) => `${row.table_name}.${row.column_name}`)
      .join(', ') || 'none'}`
  );

  if (verify) {
    const requiredColumns = [
      'loans.email',
      'loans.address',
      'loans.start_date',
      'loans.notes',
      'loans.user_id',
      'payments.id',
      'payments.loan_id',
      'payments.user_id',
      'payments.amount',
      'payments.payment_date',
      'payments.note',
      'payments.created_at',
    ];
    const columnNames = columns.map(
      (row) => `${row.table_name}.${row.column_name}`
    );
    const missingColumns = requiredColumns.filter(
      (column) => !columnNames.includes(column)
    );
    const requiredPolicies = [
      'loans.loan_select_own',
      'loans.loan_insert_own',
      'loans.loan_update_own',
      'loans.loan_delete_own',
      'payments.payment_select_own',
      'payments.payment_insert_own',
      'payments.payment_update_own',
      'payments.payment_delete_own',
    ];
    const policyNames = policies.map(
      (row) => `${row.tablename}.${row.policyname}`
    );
    const missingPolicies = requiredPolicies.filter(
      (policy) => !policyNames.includes(policy)
    );

    if (missingColumns.length || missingPolicies.length) {
      throw new Error(
        `Missing columns: ${missingColumns.join(', ') || 'none'}; ` +
          `missing policies: ${missingPolicies.join(', ') || 'none'}`
      );
    }
  }
  console.log(
    `Policies found: ${policies
      .map((row) => `${row.tablename}.${row.policyname}`)
      .join(', ') || 'none'}`
  );

  return policies;
}

// Escape a policy name before placing it in SQL.
function quoteIdentifier(value) {
  return `"${String(value).replace(/"/g, '""')}"`;
}

// Run the upgrade SQL with live policy names.
async function runMigration(token, ref, policies) {
  const sqlPath = resolve(process.cwd(), 'supabase-upgrade.sql');
  const sql = await readFile(sqlPath, 'utf8');
  const dropPolicies = policies
    .map(
      (row) =>
        `DROP POLICY IF EXISTS ${quoteIdentifier(row.policyname)} ON public.${quoteIdentifier(row.tablename)};`
    )
    .join('\n');

  const migration = sql.replace('-- {{DROP_OLD_POLICIES}}', dropPolicies);
  await runQuery(token, ref, migration, false);
}

// Update email confirmation and redirect settings.
async function updateAuth(token, ref, siteUrl, redirectUrls) {
  const body = {
    mailer_autoconfirm: false,
    mailer_subjects_confirmation: 'Your Loan Manager verification code',
    mailer_templates_confirmation_content:
      '<h2>Your verification code</h2><p>Your code is: <b>{{ .Token }}</b></p>',
    site_url: siteUrl,
    uri_allow_list: redirectUrls,
  };

  await apiRequest('PATCH', `/v1/projects/${ref}/config/auth`, token, body);
  const config = await apiRequest('GET', `/v1/projects/${ref}/config/auth`, token);

  if (
    config.mailer_autoconfirm !== false ||
    config.mailer_subjects_confirmation !== body.mailer_subjects_confirmation ||
    config.mailer_templates_confirmation_content !==
      body.mailer_templates_confirmation_content
  ) {
    throw new Error('Auth settings did not match the requested values.');
  }
}

// Fetch the anon key and write the public Vite variables.
async function writePublicEnv(token, ref) {
  const keys = await apiRequest(
    'GET',
    `/v1/projects/${ref}/api-keys?reveal=true`,
    token
  );
  const anonKey = Array.isArray(keys)
    ? keys.find((key) => key.name === 'anon')?.api_key
    : undefined;

  if (!anonKey) throw new Error('The anon API key was not returned.');

  const envPath = resolve(process.cwd(), '.env');
  let envText = '';
  try {
    envText = await readFile(envPath, 'utf8');
  } catch {
    envText = '';
  }

  const values = {
    VITE_SUPABASE_URL: `https://${ref}.supabase.co`,
    VITE_SUPABASE_ANON_KEY: anonKey,
  };
  const lines = envText.split(/\r?\n/).filter(Boolean);

  for (const [key, value] of Object.entries(values)) {
    const index = lines.findIndex((line) => line.startsWith(`${key}=`));
    if (index >= 0) lines[index] = `${key}=${value}`;
    else lines.push(`${key}=${value}`);
  }

  await writeFile(envPath, `${lines.join('\n')}\n`, 'utf8');
}

// Print a short success or failure for one setup step.
async function runStep(label, action) {
  try {
    const result = await action();
    console.log(`OK: ${label}`);
    return result;
  } catch (err) {
    console.error(`FAILED: ${label} - ${err.message}`);
    throw err;
  }
}

// Run all setup steps in order.
async function main() {
  const env = await readEnvFile('.env.local');
  const token = env.SUPABASE_ACCESS_TOKEN;
  const ref = env.SUPABASE_PROJECT_REF;
  const siteUrl = env.SITE_URL || 'http://localhost:5173';
  const redirectUrls = env.REDIRECT_URLS || 'http://localhost:5173';

  if (!token || !ref) {
    throw new Error(
      'Add SUPABASE_ACCESS_TOKEN and SUPABASE_PROJECT_REF to .env.local.'
    );
  }

  let policies = [];
  await runStep('Inspect current schema', async () => {
    policies = await inspectSchema(token, ref);
  });
  await runStep('Run database upgrade', () => runMigration(token, ref, policies));
  await runStep('Verify database upgrade', () =>
    inspectSchema(token, ref, true)
  );
  await runStep('Update email confirmation settings', () =>
    updateAuth(token, ref, siteUrl, redirectUrls)
  );
  await runStep('Write public Supabase environment values', () =>
    writePublicEnv(token, ref)
  );

  const nullRows = await runQuery(
    token,
    ref,
    `SELECT COUNT(*) AS count FROM public.loans WHERE user_id IS NULL`,
    true
  );
  const count = Number(queryRows(nullRows)[0]?.count || 0);
  if (count > 0) {
    console.log(
      `NOTICE: ${count} old loan row(s) have no user_id. Assign them only after choosing the correct user:`
    );
    console.log(
      `UPDATE public.loans SET user_id = '<USER_ID>' WHERE user_id IS NULL;`
    );
  }

  console.log('Supabase setup finished.');
}

main().catch((err) => {
  console.error(`Setup stopped: ${err.message}`);
  process.exitCode = 1;
});
