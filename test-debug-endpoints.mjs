// Quick test script for debug endpoints
// Run with: node test-debug-endpoints.mjs

async function testEndpoint(url, name) {
  console.log(`\n=== Testing: ${name} ===`);
  console.log(`URL: ${url}`);
  
  try {
    const response = await fetch(url);
    const data = await response.json();
    
    console.log(`Status: ${response.status} ${response.statusText}`);
    console.log(`Response:`, JSON.stringify(data, null, 2));
    
    return { success: response.ok, data };
  } catch (error) {
    console.error(`Error: ${error.message}`);
    return { success: false, error: error.message };
  }
}

async function main() {
  console.log('🧪 Debug Endpoints Test Suite\n');
  
  // Test 1: System Validation
  const validation = await testEndpoint(
    'http://localhost:3000/api/test/verif-system',
    'System Validation'
  );
  
  if (validation.success && validation.data.success) {
    console.log('✅ All validation tests passed!');
  } else {
    console.log('❌ Validation failed');
  }
  
  // Test 2: Debug State API (will fail if no campaign exists)
  const state = await testEndpoint(
    'http://localhost:3000/api/debug/state?campaignId=test-campaign',
    'Debug State API'
  );
  
  if (state.success) {
    console.log('✅ State API working');
  } else {
    console.log('⚠️  State API returned error (expected if no campaign exists)');
  }
  
  console.log('\n📋 Summary:');
  console.log('- Validation Endpoint:', validation.success ? '✅ PASS' : '❌ FAIL');
  console.log('- State API:', state.success ? '✅ PASS' : '⚠️  NO DATA');
  console.log('\n💡 To test UI pages, open your browser to:');
  console.log('   - http://localhost:3000/debug/dm-sandbox');
  console.log('   - http://localhost:3000/debug/scene-graph');
}

main().catch(console.error);
