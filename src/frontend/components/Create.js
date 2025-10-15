import { useState } from 'react'
import { ethers } from "ethers"
import { Row, Form, Button } from 'react-bootstrap'

// Mock IPFS service for testing (replace with real IPFS in production)
const mockIPFSUpload = async (file) => {
    return new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = () => {
            const mockHash = 'Qm' + Math.random().toString(36).substring(2, 15);
            resolve({ path: mockHash });
        };
        reader.readAsArrayBuffer(file);
    });
};

const mockIPFSJSON = async (data) => {
    return new Promise((resolve) => {
        const mockHash = 'Qm' + Math.random().toString(36).substring(2, 15);
        resolve({ path: mockHash });
    });
};

// Mock metadata service to avoid fetch errors
const mockMetadataService = {
    async fetch(uri) {
        return {
            json: async () => ({
                name: "Test NFT",
                description: "A test NFT created in the marketplace",
                image: "https://via.placeholder.com/300x300/007bff/ffffff?text=Test+NFT"
            })
        };
    }
};

const Create = ({ marketplace, nft, account }) => {
  const [image, setImage] = useState('')
  const [price, setPrice] = useState('')
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const handleFileUpload = async (event) => {
    const file = event.target.files[0]
    if (file) {
      try {
        console.log('File selected:', file.name);
        const result = await mockIPFSUpload(file);
        console.log('Mock IPFS upload result:', result);
        // Create a local preview URL for the selected file
        const imageUrl = URL.createObjectURL(file);
        setImage(imageUrl);
        console.log('Image preview URL created:', imageUrl);
      } catch (error) {
        console.log("File upload error: ", error)
        alert('Error uploading file: ' + error.message);
      }
    }
  }
  const createNFT = async () => {
    console.log('Form values:', { image, name, description, price });
    console.log('Contracts:', { marketplace: !!marketplace, nft: !!nft, account: !!account });
    
    if(!image || !name || !description || !price) {
        const missingFields = [];
        if (!image) missingFields.push('Image');
        if (!name) missingFields.push('Name');
        if (!description) missingFields.push('Description');
        if (!price) missingFields.push('Price');
        alert(`Please fill in all fields. Missing: ${missingFields.join(', ')}`);
        return;
    }
    if(!account) {
        alert('Please connect your wallet first');
        return;
    }
    if(!marketplace || !nft) {
        alert('Contracts not loaded yet. Please wait and try again.');
        return;
    }
    
    try{
      console.log('Step 1: Uploading metadata...');
      const result = await mockIPFSJSON({image, price, name, description})
      console.log('Step 1 completed - Metadata uploaded:', result);
      
      console.log('Step 2: Starting mint and list process...');
      await mintThenList(result)
      console.log('Step 2 completed - NFT created and listed successfully');
      
    } catch(error) {
      console.error("Error creating NFT:", error);
      console.error("Error stack:", error.stack);
      alert('Error creating NFT: ' + error.message);
    }
  }
  const mintThenList = async (result) => {
    try {
      // Use a mock URI for testing - in production this would be a real IPFS hash
      const uri = `https://api.npoint.io/2f1b2c3d4e5f6a7b8c9d/${result.path}`
      console.log('Step 2a: Minting NFT with URI:', uri);
      
      // mint nft 
      console.log('Step 2b: Calling nft.mint()...');
      const mintTx = await nft.mint(uri)
      console.log('Step 2c: Waiting for mint transaction...');
      await mintTx.wait()
      console.log('Step 2d: NFT minted successfully');
      
      // get tokenId of new nft 
      console.log('Step 2e: Getting token count...');
      let id;
      try {
        id = await nft.tokenCount();
        console.log('Step 2f: Token count:', id.toString());
      } catch (error) {
        console.log('Error getting token count, using fallback:', error);
        id = 1; // Fallback to 1 if tokenCount fails
      }
      
      // approve marketplace to spend nft
      console.log('Step 2g: Approving marketplace...');
      const approveTx = await nft.setApprovalForAll(marketplace.address, true)
      console.log('Step 2h: Waiting for approval transaction...');
      await approveTx.wait()
      console.log('Step 2i: Marketplace approved');
      
      // add nft to marketplace
      console.log('Step 2j: Listing NFT...');
      const listingPrice = ethers.utils.parseEther(price.toString())
      console.log('Listing NFT for price:', ethers.utils.formatEther(listingPrice), 'ETH');
      const listTx = await marketplace.makeItem(nft.address, id, listingPrice)
      console.log('Step 2k: Waiting for list transaction...');
      await listTx.wait()
      console.log('Step 2l: NFT listed successfully');
      
      alert('NFT created and listed successfully!');
      
      // Clear form
      setImage('');
      setName('');
      setDescription('');
      setPrice('');
      
      // Redirect to home page to see the new NFT
      window.location.href = '/';
      
    } catch (error) {
      console.error('Error in mintThenList:', error);
      console.error('Error details:', {
        message: error.message,
        code: error.code,
        reason: error.reason,
        stack: error.stack
      });
      alert('Error creating NFT: ' + error.message);
    }
  }
  return (
    <div className="container-fluid mt-5">
      <div className="row">
        <main role="main" className="col-lg-12 mx-auto" style={{ maxWidth: '1000px' }}>
          <div className="content mx-auto">
            {!account ? (
              <div className="text-center">
                <h3>Please connect your wallet to create an NFT</h3>
              </div>
            ) : (
              <Row className="g-4">
                <Form.Control
                  type="file"
                  required
                  name="file"
                  onChange={handleFileUpload}
                />
                <Form.Control 
                  onChange={(e) => setName(e.target.value)} 
                  size="lg" 
                  required 
                  type="text" 
                  placeholder="Name"
                  value={name}
                />
                <Form.Control 
                  onChange={(e) => setDescription(e.target.value)} 
                  size="lg" 
                  required 
                  as="textarea" 
                  placeholder="Description"
                  value={description}
                />
                <Form.Control 
                  onChange={(e) => setPrice(e.target.value)} 
                  size="lg" 
                  required 
                  type="number" 
                  placeholder="Price in ETH"
                  value={price}
                />
                {image && (
                  <div className="text-center">
                    <img src={image} alt="Preview" style={{ maxWidth: '200px', maxHeight: '200px' }} />
                  </div>
                )}
                <div className="d-grid px-0">
                  <Button onClick={createNFT} variant="primary" size="lg">
                    Create & List NFT!
                  </Button>
                </div>
              </Row>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}

export default Create