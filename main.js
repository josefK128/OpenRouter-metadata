// main.js - LangChain.js implementation with OpenRouter models

/*
USAGE:
cd Web-OpenRouter-metadata
Web-OpenRouter-metadata> npm run dev

enter localhost:5173  in browser url area

copy and paste the OPENROUTER_API_KEY value into 'enter OpenRouter API Key'
text area.

choose a .gltf, .glb or .txt file (the text-file must contain the following:
{"extras":{"metadata":"<string>"}}

Use buttons for two possible actions:
[1] Summarize summarizes the 'extras.metadata' document  - writes to Summary
[2] Ask a Question returns answers to metadata queries - writes to Answer
*/


import { HumanMessage } from "@langchain/core/messages";
import { ChatOpenAI, OpenAIEmbeddings } from "@langchain/openai";
import { RecursiveCharacterTextSplitter } from "langchain/text_splitter";
import { MemoryVectorStore } from "langchain/vectorstores/memory";
import { RetrievalQAChain } from "langchain/chains";



let fileContent = null;
let metadata = null;
let vectorStore = null;
let docs = null;
let model = null;


//get OpenRouter API_KEY
let api_key='';

// Load the key on app load
const savedKey = localStorage.getItem('openrouter_api_key');
if (savedKey) {
  api_key = savedKey;
  //document.getElementById('apiKeyInput').value = 'OPENROUTER_API_KEY Token recovered from localStorage - please continue below';
  console.log('OPENROUTER_API_KEY recovered from localStorage - make your requests.');
}

//button to save the API_KEY in LocalStorage for future sessions
document.getElementById('saveApiKeyBtn').addEventListener('click', () => {
    const input = document.getElementById('apiKeyInput').value.trim();

    if (input) {
      api_key = input;
      console.log('API key saved:', api_key);
      // Optionally, store it in localStorage (if persistence is desired)
      localStorage.setItem('openrouter_api_key', api_key);
    } else {
      alert('Please enter a valid API key.');
    }
});



// Initialize OpenRouter connection
const llm = new ChatOpenAI({
  modelName: "mistralai/mistral-small-3.2-24b-instruct:free",   //for others see openrouter.ai/models
    //modelName: "meta-llama/llama-2-13b-chat",   //for others see openrouter.ai/models
    //modelName: "x-ai/grok-3-mini-beta",
    openAIApiKey: api_key,                     //OPENROUTER_API_KEY
    configuration: {
        baseURL: "https://openrouter.ai/api/v1",
        headers: {
            "HTTP-Referer": "https://dome-vr.com",   //optional
            "X-Title": "Web-llama"
        }
    },
    temperature:0
});

//diagnostics
console.log("LLM object:", llm);


//buttons for two possible actions - summarize and query
document.getElementById("summarizeBtn").addEventListener("click", summarizeFile);
document.getElementById("askBtn").addEventListener("click", askQuestion);



// Function to extract JSON from .glb (json + binary file)
function extractJsonContent(text) {
  const jsonStartKeyword = 'JSON';
  const keywordIndex = text.indexOf(jsonStartKeyword);
  if (keywordIndex === -1) {
    return null; // 'JSON' keyword not found
  }

  const openBraceIndex = text.indexOf('{', keywordIndex);
  if (openBraceIndex === -1) {
    return null; // Opening brace not found after 'JSON'
  }

  // Track the brace depth to find the matching closing brace
  let depth = 0;
  let endIndex = openBraceIndex;

  for (let i = openBraceIndex; i < text.length; i++) {
    if (text[i] === '{') {
      depth++;
    } else if (text[i] === '}') {
      depth--;
      if (depth === 0) {
        endIndex = i;
        break;
      }
    }
  }

  if (depth !== 0) {
    return null; // Unbalanced braces
  }

  const jsonContent = text.slice(openBraceIndex, endIndex + 1);  
  return jsonContent;
}
  


//function to extract {'extras': {'metadata':<string>}} from JSON
async function extractExtrasMetadata(file) {
  try {
    //get fileExtension
    const fullName = file.name;
    const lastDotIndex = fullName.lastIndexOf('.');
    const fileName = lastDotIndex !== -1 ? fullName.slice(0, lastDotIndex) : fullName;
    const fileExtension = lastDotIndex !== -1 ? fullName.slice(lastDotIndex + 1) : '';
    console.log(`fileExtension = ${fileExtension}`);

    fileContent = await file.text();
    //console.log(`fileContent = ${fileContent}`) 

    //if file is .glb convert to.gltf
    if(fileExtension === 'glb'){
      fileContent = extractJsonContent(fileContent);
    }
    //console.log(`fileContent = ${fileContent}`) 

    //clean the content of unescaped line characters \n,\t,...
    fileContent = fileContent.replace(/[\u0000-\u001F]/g, " ");  // replace control chars with space

    // Try to parse the whole file as JSON first
    let json = null;
    try {
      json = JSON.parse(fileContent);
      console.log(`in extractExtrasMetadata json =`); 
      console.dir(json); 
    } catch {
      // If it's not clean JSON, try to extract a JSON-like object from the text using RegExp
      const match = fileContent.match(/{[\s\S]*}/);

      if (match) {
        json = JSON.parse(match[0]);
      } else {
        throw new Error("No JSON found in file - try another file");
      }
    }

    // Check for 'extras.metadata'
    if (
      json &&
      typeof json === "object" &&
      json.extras &&
      typeof json.extras === "object" &&
      json.extras.metadata &&
      typeof json.extras.metadata === "string"
    ) {
      return JSON.stringify(json.extras.metadata);
      //console.log(`s = ${s}`);
      //return s;
    } else {
      return `'extras.metadata' does not exist`;
    }

  } catch (err) {
    console.error("Error extracting metadata:", err);
    return `'extras.metadata' does not exist`;
  }
}



//function to summarize extracted metadata
async function summarizeFile() {
  const fileInput = document.getElementById("fileInput");
  const summaryBox = document.getElementById("summaryOutput");
  api_key = document.getElementById("apiKeyInput").value;

  if (!api_key) {
    alert("Please enter your OpenAI API key.");
    return;
  }

  if (!fileInput.files.length) {
    alert("Please upload a .gltf file by giving a filepath");
    return;
  }

  try {
    const file = fileInput.files[0];
    console.log(`file = ${file}`);

    //get metadata if it exists
    metadata = await extractExtrasMetadata(file);
    console.log(`typeof metadata = ${typeof metadata}`);
    console.log(`metadata = ${metadata}`);

    const splitter = new RecursiveCharacterTextSplitter({ chunkSize: 1000, chunkOverlap: 100 });
    docs = await splitter.createDocuments([metadata]);
    console.log(`docs = ${docs}:`);
    console.dir(docs);

    //diagnostics
    console.log(`before embeddings openAIApiKey = ${api_key}`);

    const embeddings = new OpenAIEmbeddings({ openAIApiKey: api_key });
    vectorStore = await MemoryVectorStore.fromDocuments(docs, embeddings);
    const retriever = vectorStore.asRetriever();
    const chain = RetrievalQAChain.fromLLM(llm, retriever);

    const prompt = `
    Please summarize the following text in 5-6 sentences for a general audience:    
    """ 
    ${metadata}
    """
    `;
    const summary = await chain.run(prompt);

    //diagnostic
    //console.log(`Summary from LLM: *${summary}*`);    
    summaryBox.value = summary;

  } catch (error) {
    console.error("Error during summarization:", error);
    summaryBox.value = "An error occurred while summarizing the file.";
  }
}



//function to query the extracted metadata, or anything else...
async function askQuestion() {
  const input = document.getElementById("questionInput");
  const output = document.getElementById("answerOutput");

  if (!metadata || !vectorStore ) {
    alert("Please summarize a file first.");
    return;
  }

  const question = input.value.trim();
  if (!question) return;

  try {
    const prompt = `Please briefly answer the following question:
    """
    ${question}
    """    
    Use the following text as a contextual reference:
    """ 
    ${metadata}
    """
    `;


    const retriever = vectorStore.asRetriever();
    const chain = RetrievalQAChain.fromLLM(model, retriever);
    const answer = await chain.run(prompt);

    //diagnostics
    console.log(`answer is ${answer}`);
    output.value = answer;

  } catch (error) {
    console.error("Error answering question:", error);
    output.value = "An error occurred while answering the question.";
  }
}
